import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ticketTypes } from "../../../src/db/schema.js";
import { createTestApp, get, login, openLoginPage, openSalesPage, postForm, type TestApp } from "../helpers/app.js";

// 画面の文言はアーキテクチャ設計書 7.2 から直接書き写す
const M05 = (n: number) => `残席が不足しているため購入できません。(残席:${n}枚)`;
const M08 = "画面の有効期限が切れました。もう一度操作してください。";
const M11 = "エラーが発生しました。時間をおいて、もう一度お試しください。";

// 品質確認(#41)の仕様との照合とバグ探索で見つかった、仕様と異なる動作(#54)。修正前のコードで失敗することを確かめてから修正する
describe("品質確認で見つかった動作の修正(#54)", () => {
  let t: TestApp;

  beforeEach(() => {
    t = createTestApp();
  });

  afterEach(() => {
    t.database.sqlite.close();
  });

  const evil = { origin: "https://evil.example", "sec-fetch-site": "cross-site" };
  const setRemaining = (id: number, remaining: number) => t.database.db.update(ticketTypes).set({ remaining }).where(eq(ticketTypes.id, id)).run();

  async function openConfirm(cookie: string, selection: string, quantity: string) {
    const { csrfToken } = await openSalesPage(t.app, cookie);
    const res = await postForm(t.app, "/purchase/confirm", { selection, quantity, csrfToken }, cookie);
    return { purchaseToken: (res.headers.get("location") ?? "").split("/").at(-1) ?? "", csrfToken };
  }

  describe("A1 CSRF の確認で拒否したログインで、ログイン中の利用者をログアウトさせない(REQ-103、REQ-102)", () => {
    it("REQ-103 ログイン中に他サイトからログインを送信させられても、Cookie を発行せず、ログイン中のセッションは有効なまま", async () => {
      const { cookie } = await login(t.app);

      const res = await postForm(t.app, "/login", { userId: "user2", password: "demo-pass-2", csrfToken: "x" }, cookie, evil);

      expect(res.status).toBe(403);
      expect(res.headers.get("set-cookie")).toBeNull();
      expect((await get(t.app, "/sales", cookie)).status).toBe(200);
    });

    it("REQ-103 ログイン中に、ログイン前に開いた古いログイン画面のフォームを送信すると、販売画面へ移り、ログイン中のセッションは有効なまま", async () => {
      const page = await openLoginPage(t.app);
      const { cookie } = await login(t.app);

      const res = await postForm(t.app, "/login", { userId: "user1", password: "demo-pass-1", csrfToken: page.csrfToken }, cookie);

      expect(res.status).toBe(303);
      expect(res.headers.get("location")).toBe("/sales");
      expect(res.headers.get("set-cookie")).toBeNull();
      expect((await get(t.app, "/sales", cookie)).status).toBe(200);
    });
  });

  it("A2 REQ-014-1 REQ-016 残席不足で確定できなかった後に「購入を確定する」を再送しても、販売画面に残席不足の理由(M05)を表示する", async () => {
    const { cookie } = await login(t.app);
    const confirm = await openConfirm(cookie, "2-5", "1");
    setRemaining(5, 0);

    await postForm(t.app, "/purchase/commit", confirm, cookie);
    const resent = await postForm(t.app, "/purchase/commit", confirm, cookie);

    expect(resent.headers.get("location")).toBe("/sales");
    expect(await (await get(t.app, "/sales", cookie)).text()).toContain(M05(0));
  });

  it("A3 REQ-105 REQ-109 16KB を超える送信は、413 で日本語のエラー画面(M11)を表示する", async () => {
    const { cookie } = await login(t.app);
    const { csrfToken } = await openSalesPage(t.app, cookie);

    const res = await postForm(t.app, "/purchase/confirm", { selection: "1-1", quantity: "1", csrfToken, padding: "a".repeat(17 * 1024) }, cookie);

    expect(res.status).toBe(413);
    expect(res.headers.get("content-type")).toContain("text/html");
    const html = await res.text();
    expect(html).toContain(M11);
    expect(html).not.toContain("Payload Too Large");
  });

  it("A4 REQ-027 ログイン中に Origin の確認で拒否したエラー画面(M08)にも、共通のヘッダー(ユーザーID、ログアウト)を表示する", async () => {
    const { cookie } = await login(t.app);
    const { csrfToken } = await openSalesPage(t.app, cookie);

    const res = await postForm(t.app, "/logout", { csrfToken }, cookie, evil);
    const html = await res.text();

    expect(res.status).toBe(403);
    expect(html).toContain(M08);
    expect(html).toContain("user1");
    expect(html).toContain('action="/logout"');
  });

  it("A6 TC-058 TC-141 REQ-025-1 REQ-104 確認画面・完了画面・購入履歴画面の応答にも、no-store、CSP、nosniff、Referrer-Policy を付ける", async () => {
    const { cookie } = await login(t.app);
    const confirm = await openConfirm(cookie, "1-2", "1");
    const confirmPage = await get(t.app, `/purchase/confirm/${confirm.purchaseToken}`, cookie);
    await postForm(t.app, "/purchase/commit", confirm, cookie);
    const responses = [confirmPage, await get(t.app, "/purchase/complete", cookie), await get(t.app, "/history", cookie)];

    for (const res of responses) {
      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
      expect(res.headers.get("referrer-policy")).toBe("no-referrer");
    }
  });

  describe("A7 HEAD /sales で、未表示のメッセージと完了の記録を消さない(REQ-013、REQ-014)", () => {
    it("REQ-014-1 残席不足で販売画面へ戻る前に HEAD /sales を受けても、次の販売画面に M05 を表示する", async () => {
      const { cookie } = await login(t.app);
      const confirm = await openConfirm(cookie, "2-5", "1");
      setRemaining(5, 0);
      await postForm(t.app, "/purchase/commit", confirm, cookie);

      await t.app.request("/sales", { method: "HEAD", headers: { cookie: `sid=${cookie}` } });

      expect(await (await get(t.app, "/sales", cookie)).text()).toContain(M05(0));
    });

    it("REQ-013-1 購入を確定した後に HEAD /sales を受けても、完了画面を表示する", async () => {
      const { cookie } = await login(t.app);
      const confirm = await openConfirm(cookie, "1-2", "1");
      await postForm(t.app, "/purchase/commit", confirm, cookie);

      await t.app.request("/sales", { method: "HEAD", headers: { cookie: `sid=${cookie}` } });

      expect((await get(t.app, "/purchase/complete", cookie)).status).toBe(200);
    });
  });
});

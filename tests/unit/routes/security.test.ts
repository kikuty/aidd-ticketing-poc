import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { pendingPurchases, purchases, ticketTypes } from "../../../src/db/schema.js";
import { createTestApp, get, login, openLoginPage, openSalesPage, postForm, sessionCookie, type TestApp } from "../helpers/app.js";

// 画面の文言はアーキテクチャ設計書 7.2 から直接書き写す
const M08 = "画面の有効期限が切れました。もう一度操作してください。";
const M12 = "ページが見つかりません。";
const PURCHASE_POSTS = ["/purchase/confirm", "/purchase/cancel", "/purchase/commit"];

const expectRedirect = (res: Response, status: 302 | 303, location: string) => {
  expect(res.status).toBe(status);
  expect(res.headers.get("location")).toBe(location);
};

describe("認証の確認・CSRF・応答ヘッダー(アーキテクチャ設計書 4章 R12、6章、7.3)", () => {
  let t: TestApp;

  beforeEach(() => {
    t = createTestApp();
  });

  afterEach(() => {
    t.database.sqlite.close();
  });

  // 購入・選択・残席の状態。CSRF 等で拒否した操作により変わらないことを確かめる
  const purchaseState = () =>
    JSON.stringify([
      t.database.db.select().from(purchases).all(),
      t.database.db.select().from(pendingPurchases).all(),
      t.database.db.select().from(ticketTypes).all(),
    ]);

  it("TC-049 REQ-003-1 未ログインで GET /sales、/purchase/confirm/任意の値、/purchase/complete、/history すると /login へ移る", async () => {
    for (const path of ["/sales", "/purchase/confirm/abc", "/purchase/complete", "/history"]) {
      expectRedirect(await get(t.app, path), 302, "/login");
    }
  });

  it("TC-050 REQ-003-1 存在しないパスは、未ログインでは /login へ移り、ログイン済みでは 404 で M12 のエラー画面を表示する", async () => {
    const { cookie } = await login(t.app);
    expectRedirect(await get(t.app, "/no-such-page"), 302, "/login");

    const res = await get(t.app, "/no-such-page", cookie);
    const html = await res.text();

    expect(res.status).toBe(404);
    expect(html).toContain(M12);
    expect(html).toContain("ログイン中:user1");
  });

  it("TC-051 REQ-003-2 未ログインで POST /purchase/confirm、/purchase/commit、/purchase/cancel すると /login へ移り、購入・残席は変わらない", async () => {
    const before = purchaseState();

    for (const path of PURCHASE_POSTS) {
      expectRedirect(await postForm(t.app, path, { csrfToken: "x", purchaseToken: "x" }), 303, "/login");
    }
    expect(purchaseState()).toBe(before);
  });

  it("TC-067 REQ-103-1 CSRF トークンがない・空・別のセッションのものの POST /purchase/* は、403 でエラー画面を表示し、購入・残席は変わらない", async () => {
    const { cookie } = await login(t.app);
    const other = await openSalesPage(t.app, (await login(t.app, "user2", "demo-pass-2")).cookie);
    const before = purchaseState();

    for (const path of PURCHASE_POSTS) {
      for (const form of [{}, { csrfToken: "" }, { csrfToken: other.csrfToken }]) {
        const res = await postForm(t.app, path, { ...form, selection: "1-1", quantity: "1" }, cookie);

        expect(res.status).toBe(403);
        expect(await res.text()).toContain(M08);
      }
    }
    expect(purchaseState()).toBe(before);
  });

  it("TC-068 REQ-103 正しいトークンでも、Origin が他のサイトの POST は 403 とし、ログアウト・購入は行わない", async () => {
    const { cookie } = await login(t.app);
    const { csrfToken } = await openSalesPage(t.app, cookie);
    const before = purchaseState();
    const evil = { origin: "https://evil.example", "sec-fetch-site": "cross-site" };

    for (const path of ["/purchase/commit", "/logout"]) {
      expect((await postForm(t.app, path, { csrfToken, purchaseToken: "x" }, cookie, evil)).status).toBe(403);
    }
    expect((await postForm(t.app, "/logout", { csrfToken }, cookie, {})).status).toBe(403);
    expect(purchaseState()).toBe(before);
    expect((await get(t.app, "/sales", cookie)).status).toBe(200);
  });

  // #54 A1 により変更(リポジトリ所有者の承認):他サイトからの送信の応答で Cookie を発行すると、ログイン中の Cookie を
  // 上書きして強制的にログアウトさせるため、Cookie を発行せず、ログイン画面へのリンクを示す
  it("REQ-103 Origin の確認で拒否したログインは、Cookie を発行せず、M08 とログイン画面へのリンクを表示する(6章 CSRF の確認の失敗)", async () => {
    const page = await openLoginPage(t.app);
    const evil = { origin: "https://evil.example", "sec-fetch-site": "cross-site" };

    const res = await postForm(t.app, "/login", { userId: "user1", password: "demo-pass-1", csrfToken: page.csrfToken }, page.cookie, evil);
    const html = await res.text();

    expect(res.status).toBe(403);
    expect(html).toContain(M08);
    expect(html).toContain('href="/login"');
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("REQ-103 ログイン後の POST 以外の状態を変えうるメソッド(PUT、PATCH、DELETE)も、CSRF トークンがなければ 403 とする", async () => {
    const { cookie } = await login(t.app);

    for (const method of ["PUT", "PATCH", "DELETE"]) {
      const res = await t.app.request("/sales", { method, headers: { cookie: `sid=${cookie}`, origin: "http://localhost" } });
      expect(res.status).toBe(403);
    }
  });

  it("REQ-103 TLS を外部で終端し Origin がリクエストの URL と異なっても、Sec-Fetch-Site が same-origin ならログアウトできる", async () => {
    const { cookie } = await login(t.app);
    const { csrfToken } = await openSalesPage(t.app, cookie);
    const proxied = { origin: "https://tickets.example", "sec-fetch-site": "same-origin" };

    expectRedirect(await postForm(t.app, "/logout", { csrfToken }, cookie, proxied), 303, "/login");
  });

  it("TC-058 TC-141 REQ-025-1 REQ-104 画面の応答に Cache-Control: no-store、Content-Security-Policy、nosniff、Referrer-Policy を付ける", async () => {
    const { cookie } = await login(t.app);
    const responses = [
      (await openLoginPage(t.app)).res,
      (await openSalesPage(t.app, cookie)).res,
      await postForm(t.app, "/logout", {}, cookie),
      await get(t.app, "/no-such-page", cookie),
      await get(t.app, "/sales"),
    ];

    for (const res of responses) {
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(res.headers.get("content-security-policy")).toBe(
        "default-src 'none'; style-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
      );
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
      expect(res.headers.get("referrer-policy")).toBe("no-referrer");
    }
  });

  it("REQ-104 本文が上限(16KB)を超える POST は 413 とし、ログイン・ログアウトしない", async () => {
    const page = await openLoginPage(t.app);
    const padding = "x".repeat(16 * 1024);

    const loginRes = await postForm(t.app, "/login", { userId: "user1", password: "demo-pass-1", csrfToken: page.csrfToken, padding }, page.cookie);
    expect(loginRes.status).toBe(413);
    expect(sessionCookie(loginRes)).toBeUndefined();

    const { cookie } = await login(t.app);
    const { csrfToken } = await openSalesPage(t.app, cookie);
    expect((await postForm(t.app, "/logout", { csrfToken, padding }, cookie)).status).toBe(413);
    expect((await get(t.app, "/sales", cookie)).status).toBe(200);
  });

  it("TC-069 REQ-103 ログイン画面を開いて5分を超えてからログインすると M08 を表示し、もう一度入力するとログインできる", async () => {
    const page = await openLoginPage(t.app);
    t.clock.now += 300_001;

    const expired = await postForm(t.app, "/login", { userId: "user1", password: "demo-pass-1", csrfToken: page.csrfToken }, page.cookie);
    const html = await expired.text();
    expect(expired.status).toBe(403);
    expect(html).toContain(M08);

    const csrfToken = /name="csrfToken" value="([^"]+)"/.exec(html)?.[1] ?? "";
    const retry = await postForm(t.app, "/login", { userId: "user1", password: "demo-pass-1", csrfToken }, sessionCookie(expired));
    expectRedirect(retry, 303, "/sales");
  });
});

import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { pendingPurchases, purchases, ticketTypes } from "../../../src/db/schema.js";
import { createTestApp, get, login, openSalesPage, postForm, type TestApp } from "../helpers/app.js";

// 確認画面の「項目名」と「値」の組を取り出す(<dt>…</dt><dd>…</dd>)
const definitions = (html: string): Record<string, string> =>
  Object.fromEntries([...html.matchAll(/<dt>([^<]*)<\/dt><dd>([\s\S]*?)<\/dd>/g)].map((m): [string, string] => [m[1] ?? "", m[2] ?? ""]));
// 指定した送信先のフォームを取り出す
const formTo = (html: string, action: string) =>
  new RegExp(`<form method="post" action="${action}"[^>]*>[\\s\\S]*?</form>`).exec(html)?.[0] ?? "";

describe("確認画面と戻る(アーキテクチャ設計書 3章、4章 R7・R8)", () => {
  let t: TestApp;

  beforeEach(() => {
    t = createTestApp();
  });

  afterEach(() => {
    t.database.sqlite.close();
  });

  // 選択を送って確認画面を開き、確認画面の HTML と購入トークンを返す
  async function openConfirm(cookie: string, selection: string, quantity: string) {
    const { csrfToken } = await openSalesPage(t.app, cookie);
    const res = await postForm(t.app, "/purchase/confirm", { selection, quantity, csrfToken }, cookie);
    const location = res.headers.get("location") ?? "";
    const page = await get(t.app, location, cookie);
    return { html: await page.text(), purchaseToken: location.split("/").at(-1) ?? "", location, csrfToken };
  }

  const remaining = (id: number) => t.database.db.select().from(ticketTypes).where(eq(ticketTypes.id, id)).get()?.remaining;

  it("TC-101 REQ-011-1 公演A の S席を1枚選ぶと、公演・券種・枚数と「25,000円 × 1枚」、合計 25,000円を表示する", async () => {
    const { html } = await openConfirm((await login(t.app)).cookie, "1-1", "1");

    expect(definitions(html)).toMatchObject({ 公演: "公演A", 券種: "S席", 枚数: "1枚" });
    expect(html).toMatch(/合計金額[\s\S]*?25,000円 × 1枚[\s\S]*?25,000円/);
  });

  it("REQ-011 代表データの合計金額:S席4枚は 100,000円、A席2枚は 12,000円、招待2枚は 0円", async () => {
    const { cookie } = await login(t.app);

    for (const [selection, quantity, unit, total] of [
      ["1-1", "4", "25,000円 × 4枚", "100,000円"],
      ["1-2", "2", "6,000円 × 2枚", "12,000円"],
      ["3-7", "2", "0円 × 2枚", "0円"],
    ] as const) {
      const { html } = await openConfirm(cookie, selection, quantity);
      expect(html).toMatch(new RegExp(`合計金額[\\s\\S]*?${unit}[\\s\\S]*?<[^>]+>${total}<`));
    }
  });

  it("REQ-012 REQ-013 確認画面に「戻る」と「購入を確定する」のフォームを置き、購入トークンと CSRF トークンを送る", async () => {
    const { html, purchaseToken, csrfToken } = await openConfirm((await login(t.app)).cookie, "1-1", "2");

    for (const [action, label] of [["/purchase/cancel", "戻る"], ["/purchase/commit", "購入を確定する"]] as const) {
      const form = formTo(html, action);
      expect(form).toContain(`name="purchaseToken" value="${purchaseToken}"`);
      expect(form).toContain(`name="csrfToken" value="${csrfToken}"`);
      expect(form).toContain(`${label}</button>`);
    }
  });

  it("TC-103 REQ-012-1 戻ると販売画面へ移り、選択を破棄する。購入は記録されず、残席は変わらない", async () => {
    const { cookie } = await login(t.app);
    const { purchaseToken, location, csrfToken } = await openConfirm(cookie, "1-2", "2");

    const res = await postForm(t.app, "/purchase/cancel", { purchaseToken, csrfToken }, cookie);

    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/sales");
    expect(t.database.db.select().from(pendingPurchases).all()).toHaveLength(0);
    expect(t.database.db.select().from(purchases).all()).toHaveLength(0);
    expect(remaining(2)).toBe(20);
    const reopened = await get(t.app, location, cookie);
    expect(reopened.status).toBe(302);
    expect(reopened.headers.get("location")).toBe("/sales");
  });

  it("REQ-026 他のセッションの購入トークンで戻るを送っても、その選択は破棄しない", async () => {
    const other = await login(t.app, "user2", "demo-pass-2");
    const { location } = await openConfirm(other.cookie, "1-1", "1");
    const { cookie } = await login(t.app);
    const { csrfToken } = await openSalesPage(t.app, cookie);

    const res = await postForm(t.app, "/purchase/cancel", { purchaseToken: location.split("/").at(-1) ?? "", csrfToken }, cookie);

    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/sales");
    expect(t.database.db.select().from(pendingPurchases).all()).toHaveLength(1);
    expect((await get(t.app, location, other.cookie)).status).toBe(200);
  });

  it("REQ-103 CSRF トークンが正しくない戻るは、403 で選択を破棄しない", async () => {
    const { cookie } = await login(t.app);
    const { purchaseToken } = await openConfirm(cookie, "1-1", "1");

    const res = await postForm(t.app, "/purchase/cancel", { purchaseToken, csrfToken: "x" }, cookie);

    expect(res.status).toBe(403);
    expect(t.database.db.select().from(pendingPurchases).all()).toHaveLength(1);
  });
});

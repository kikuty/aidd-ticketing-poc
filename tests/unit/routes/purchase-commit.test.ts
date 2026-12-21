import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { pendingPurchases, purchases, ticketTypes } from "../../../src/db/schema.js";
import { createTestApp, get, login, openSalesPage, postForm, type TestApp } from "../helpers/app.js";

// 画面の文言はアーキテクチャ設計書 7.2 から直接書き写す
const M09 = "この購入はすでに処理されたか、無効になっています。もう一度選んでください。";
const M10 = "購入が完了しました。";

describe("購入の確定と完了画面(アーキテクチャ設計書 4章 R5・R9・R10、5章)", () => {
  let t: TestApp;

  beforeEach(() => {
    t = createTestApp();
  });

  afterEach(() => {
    t.database.sqlite.close();
  });

  // 選択を送って確認画面へ移り、購入トークンと CSRF トークンを返す
  async function openConfirm(cookie: string, selection: string, quantity: string) {
    const { csrfToken } = await openSalesPage(t.app, cookie);
    const res = await postForm(t.app, "/purchase/confirm", { selection, quantity, csrfToken }, cookie);
    const location = res.headers.get("location") ?? "";
    return { purchaseToken: location.split("/").at(-1) ?? "", location, csrfToken };
  }

  // 確認画面の「購入を確定する」を送る
  async function commit(cookie: string, selection: string, quantity: string) {
    const confirm = await openConfirm(cookie, selection, quantity);
    const res = await postForm(t.app, "/purchase/commit", { purchaseToken: confirm.purchaseToken, csrfToken: confirm.csrfToken }, cookie);
    return { ...confirm, res };
  }

  const remaining = (id: number) => t.database.db.select().from(ticketTypes).where(eq(ticketTypes.id, id)).get()?.remaining;
  const allPurchases = () => t.database.db.select().from(purchases).all();

  function expectCompleted(res: Response) {
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/purchase/complete");
  }

  it("TC-107 REQ-013-1 公演A の A席を2枚確定すると、購入を1件記録し、残席を18に減らし、選択を破棄して完了画面へ移る", async () => {
    const { cookie } = await login(t.app);

    const { res, purchaseToken } = await commit(cookie, "1-2", "2");

    expectCompleted(res);
    expect(allPurchases()).toHaveLength(1);
    expect(allPurchases()[0]).toMatchObject({ userId: 1, ticketTypeId: 2, quantity: 2, unitPrice: 6000, totalPrice: 12000, purchasedAt: t.clock.now, purchaseToken });
    expect(remaining(2)).toBe(18);
    expect(t.database.db.select().from(pendingPurchases).all()).toHaveLength(0);
  });

  it("TC-108 REQ-013-2 公演B の学生を1枚、A席を3枚確定すると、残席は0になり、販売画面で両方が「売り切れ」", async () => {
    const { cookie } = await login(t.app);

    expectCompleted((await commit(cookie, "2-5", "1")).res);
    expectCompleted((await commit(cookie, "2-4", "3")).res);

    expect([remaining(4), remaining(5)]).toEqual([0, 0]);
    const { html } = await openSalesPage(t.app, cookie);
    for (const id of ["t-2-4", "t-2-5"]) {
      const label = new RegExp(`<label for="${id}"[^>]*>[\\s\\S]*?</label>`).exec(html)?.[0] ?? "";
      expect(label).toContain("売り切れ");
      expect(label).toMatch(/<input[^>]*disabled/);
    }
  });

  it("TC-109 REQ-013-3 公演C の招待を1枚確定すると、合計金額 0円の購入を記録する(購入履歴での表示は Issue 8)", async () => {
    const { cookie } = await login(t.app);

    expectCompleted((await commit(cookie, "3-7", "1")).res);

    expect(allPurchases()).toMatchObject([{ userId: 1, ticketTypeId: 7, quantity: 1, unitPrice: 0, totalPrice: 0 }]);
    expect(remaining(7)).toBe(4);
  });

  it("TC-119 REQ-016-3 同じ購入トークンで2回確定を送ると、2回目は確定せず完了画面へ移る。購入は1件", async () => {
    const { cookie } = await login(t.app);
    const { purchaseToken, csrfToken } = await commit(cookie, "1-2", "2");

    const second = await postForm(t.app, "/purchase/commit", { purchaseToken, csrfToken }, cookie);

    expectCompleted(second);
    expect(allPurchases()).toHaveLength(1);
    expect(remaining(2)).toBe(18);
  });

  it("TC-105 REQ-012 REQ-016 戻るで破棄した選択の購入トークンで確定を送ると、販売画面へ移り M09。購入されない", async () => {
    const { cookie } = await login(t.app);
    const { purchaseToken, csrfToken } = await openConfirm(cookie, "1-2", "2");
    await postForm(t.app, "/purchase/cancel", { purchaseToken, csrfToken }, cookie);

    const res = await postForm(t.app, "/purchase/commit", { purchaseToken, csrfToken }, cookie);

    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/sales");
    expect((await openSalesPage(t.app, cookie)).html).toMatch(new RegExp(`role="alert"[^>]*>[\\s\\S]*?${M09}`));
    expect(allPurchases()).toHaveLength(0);
    expect(remaining(2)).toBe(20);
  });

  it("REQ-016 REQ-022 形式の正しくない購入トークンで確定を送ると、販売画面へ移り M09。購入されない", async () => {
    const { cookie } = await login(t.app);
    const { csrfToken } = await openSalesPage(t.app, cookie);

    for (const purchaseToken of ["", "no-such-token", "0".repeat(32)]) {
      const res = await postForm(t.app, "/purchase/commit", { purchaseToken, csrfToken }, cookie);
      expect(res.status).toBe(303);
      expect(res.headers.get("location")).toBe("/sales");
    }
    expect(allPurchases()).toHaveLength(0);
  });

  it("REQ-026 他のセッションの購入トークンで確定を送っても確定せず、販売画面へ移り M09。その選択は残る", async () => {
    const other = await login(t.app, "user2", "demo-pass-2");
    const { purchaseToken } = await openConfirm(other.cookie, "1-1", "1");
    const { cookie } = await login(t.app);
    const { csrfToken } = await openSalesPage(t.app, cookie);

    const res = await postForm(t.app, "/purchase/commit", { purchaseToken, csrfToken }, cookie);

    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/sales");
    expect((await openSalesPage(t.app, cookie)).html).toContain(M09);
    expect(allPurchases()).toHaveLength(0);
    expect(t.database.db.select().from(pendingPurchases).all()).toHaveLength(1);
  });

  it("TC-120 REQ-017-1 確認画面を表示した後、5分を超えてから確定を送ると、ログイン画面へ移る。購入は記録されない", async () => {
    const { cookie } = await login(t.app);
    const { purchaseToken, csrfToken } = await openConfirm(cookie, "1-2", "2");
    t.clock.now += 300_001;

    const res = await postForm(t.app, "/purchase/commit", { purchaseToken, csrfToken }, cookie);

    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/login");
    expect(allPurchases()).toHaveLength(0);
    expect(remaining(2)).toBe(20);
  });

  it("REQ-103 CSRF トークンが正しくない確定は、403 で購入しない", async () => {
    const { cookie } = await login(t.app);
    const { purchaseToken } = await openConfirm(cookie, "1-2", "2");

    const res = await postForm(t.app, "/purchase/commit", { purchaseToken, csrfToken: "x" }, cookie);

    expect(res.status).toBe(403);
    expect(allPurchases()).toHaveLength(0);
    expect(remaining(2)).toBe(20);
  });

  it("REQ-018-1 確定の後の完了画面に、M10 と販売画面へ戻るリンクを表示する", async () => {
    const { cookie } = await login(t.app);
    await commit(cookie, "1-2", "2");

    const res = await get(t.app, "/purchase/complete", cookie);

    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain(`<h1>${M10}</h1>`);
    expect(html).toMatch(/<a href="\/sales"[^>]*>販売画面へ戻る<\/a>/);
  });

  it("TC-087 REQ-026-2 ログイン済みで、購入せずに完了画面を開くと、販売画面へ移る", async () => {
    const { cookie } = await login(t.app);

    const res = await get(t.app, "/purchase/complete", cookie);

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/sales");
  });

  it("REQ-026 他のセッションで確定しても、このセッションの完了画面は開けない", async () => {
    const other = await login(t.app, "user2", "demo-pass-2");
    await commit(other.cookie, "1-1", "1");
    const { cookie } = await login(t.app);

    const res = await get(t.app, "/purchase/complete", cookie);

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/sales");
  });

  it("R5 販売画面を開くと完了の記録を消去し、その後は完了画面を開けず、同じ購入トークンの確定は M09 になる", async () => {
    const { cookie } = await login(t.app);
    const { purchaseToken, csrfToken } = await commit(cookie, "1-2", "2");
    expect((await get(t.app, "/purchase/complete", cookie)).status).toBe(200);

    await openSalesPage(t.app, cookie);

    const complete = await get(t.app, "/purchase/complete", cookie);
    expect(complete.status).toBe(302);
    expect(complete.headers.get("location")).toBe("/sales");
    const again = await postForm(t.app, "/purchase/commit", { purchaseToken, csrfToken }, cookie);
    expect(again.headers.get("location")).toBe("/sales");
    expect((await openSalesPage(t.app, cookie)).html).toContain(M09);
    expect(allPurchases()).toHaveLength(1);
  });
});

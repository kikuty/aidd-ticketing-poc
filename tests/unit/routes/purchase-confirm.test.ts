import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { pendingPurchases, purchases } from "../../../src/db/schema.js";
import { createTestApp, get, login, openSalesPage, postForm, type TestApp } from "../helpers/app.js";

// 画面の文言はアーキテクチャ設計書 7.2 から直接書き写す
const M03 = "公演・券種と枚数を選んでください。";
const M04 = "選択の内容が正しくありません。もう一度選んでください。";
const M05 = (n: number) => `残席が不足しているため購入できません。(残席:${n}枚)`;
const M06 = (n: number) => `1つの公演で購入できるのは4枚までです。(購入済み:${n}枚)`;
const ALL_MESSAGES = /公演・券種と枚数を選んでください|選択の内容が正しくありません|残席が不足しているため|1つの公演で購入できるのは4枚までです。\(/;
// 購入トークンは 32 バイトの乱数を base64url で表した 43 文字(アーキテクチャ設計書 4章、ADR-0004)
const CONFIRM_URL = /^\/purchase\/confirm\/[A-Za-z0-9_-]{43}$/;

describe("選択と確認画面への遷移(アーキテクチャ設計書 4章 R5〜R7)", () => {
  let t: TestApp;

  beforeEach(() => {
    t = createTestApp();
  });

  afterEach(() => {
    t.database.sqlite.close();
  });

  // ログインし、販売画面のフォームから選択を送る
  async function select(form: { selection?: string; quantity?: string }, user = 1) {
    const { cookie } = await login(t.app, `user${user}`, `demo-pass-${user}`);
    return { cookie, res: await selectAs(cookie, form) };
  }

  async function selectAs(cookie: string, form: { selection?: string; quantity?: string }) {
    const { csrfToken } = await openSalesPage(t.app, cookie);
    return postForm(t.app, "/purchase/confirm", { ...form, csrfToken }, cookie);
  }

  // 購入済みの状態を作る(購入の確定は Issue 7 で実装するため、購入の表に直接登録する)
  function purchased(userId: number, ticketTypeId: number, quantity: number, unitPrice = 1000) {
    t.database.db
      .insert(purchases)
      .values({ userId, ticketTypeId, quantity, unitPrice, totalPrice: unitPrice * quantity, purchasedAt: t.clock.now, purchaseToken: randomUUID() })
      .run();
  }

  const pendingCount = () => t.database.db.select().from(pendingPurchases).all().length;

  // 確認画面へ移ったこと(303、購入トークンの URL)と、その URL で確認画面を表示できることを確かめる
  async function expectConfirm(res: Response, cookie: string) {
    expect(res.status).toBe(303);
    const location = res.headers.get("location") ?? "";
    expect(location).toMatch(CONFIRM_URL);
    const page = await get(t.app, location, cookie);
    expect(page.status).toBe(200);
    expect(await page.text()).toContain("<h1>購入内容の確認</h1>");
  }

  // 販売画面へ戻り(303)、販売画面にメッセージを表示し、選択を保存しないことを確かめる
  async function expectRejected(res: Response, cookie: string, message: string) {
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/sales");
    const { html } = await openSalesPage(t.app, cookie);
    expect(html).toMatch(new RegExp(`role="alert"[^>]*>[\\s\\S]*?${message.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
    expect(pendingCount()).toBe(0);
  }

  it("TC-072 REQ-008-2 売り切れの公演B の S席を1枚選ぶと、販売画面へ戻り M05(残席:0枚)。選択は保存されない", async () => {
    const { cookie, res } = await select({ selection: "2-3", quantity: "1" });

    await expectRejected(res, cookie, M05(0));
  });

  it("TC-074 REQ-009-1 公演A の A席2枚・3枚、公演C の一般1枚は、選択を保存して確認画面へ移る", async () => {
    const { cookie } = await login(t.app);

    for (const [selection, quantity, ticketTypeId] of [["1-2", "2", 2], ["1-2", "3", 2], ["3-6", "1", 6]] as const) {
      const res = await selectAs(cookie, { selection, quantity });
      await expectConfirm(res, cookie);
      const token = (res.headers.get("location") ?? "").split("/").at(-1);
      const row = t.database.db.select().from(pendingPurchases).all().find((r) => r.purchaseToken === token);
      expect(row).toMatchObject({ ticketTypeId, quantity: Number(quantity), createdAt: t.clock.now });
    }
    expect(pendingCount()).toBe(3);
  });

  it("TC-075 REQ-010-1 公演B の A席(残席3)を4枚、学生(残席1)を2枚選ぶと、M05(残席:3枚)、M05(残席:1枚)", async () => {
    const { cookie } = await login(t.app);

    await expectRejected(await selectAs(cookie, { selection: "2-4", quantity: "4" }), cookie, M05(3));
    await expectRejected(await selectAs(cookie, { selection: "2-5", quantity: "2" }), cookie, M05(1));
  });

  it("TC-076 REQ-010-2 公演B の A席を3枚、学生を1枚(残席ちょうど)は確認画面へ移る", async () => {
    const { cookie } = await login(t.app);

    await expectConfirm(await selectAs(cookie, { selection: "2-4", quantity: "3" }), cookie);
    await expectConfirm(await selectAs(cookie, { selection: "2-5", quantity: "1" }), cookie);
  });

  it("TC-077 REQ-010-3 公演A を計3枚購入済みで、公演A の A席を2枚、S席を2枚選ぶと、いずれも M06(購入済み:3枚)", async () => {
    purchased(1, 1, 1);
    purchased(1, 2, 2);
    const { cookie } = await login(t.app);

    await expectRejected(await selectAs(cookie, { selection: "1-2", quantity: "2" }), cookie, M06(3));
    await expectRejected(await selectAs(cookie, { selection: "1-1", quantity: "2" }), cookie, M06(3));
  });

  it("TC-078 REQ-010-3 TC-077 と同じ状態で、公演C の一般を4枚は確認画面へ移る(上限は公演ごと)", async () => {
    purchased(1, 1, 1);
    purchased(1, 2, 2);
    const { cookie } = await login(t.app);

    await expectConfirm(await selectAs(cookie, { selection: "3-6", quantity: "4" }), cookie);
  });

  it("TC-079 REQ-010-4 公演A を3枚購入済みで1枚、2枚購入済みで2枚(累計4枚ちょうど)は確認画面へ移る", async () => {
    purchased(1, 1, 3);
    purchased(2, 2, 2);

    const first = await select({ selection: "1-2", quantity: "1" }, 1);
    await expectConfirm(first.res, first.cookie);
    const second = await select({ selection: "1-1", quantity: "2" }, 2);
    await expectConfirm(second.res, second.cookie);
  });

  it("TC-080 REQ-010-5 user1 が公演A を4枚購入済みでも、user2、user3 は公演A を1枚選べる(上限は購入者ごと)", async () => {
    purchased(1, 1, 4);

    for (const user of [2, 3]) {
      const { cookie, res } = await select({ selection: "1-1", quantity: "1" }, user);
      await expectConfirm(res, cookie);
    }
  });

  it("TC-081 REQ-010-6 user1 が公演A を4枚購入済みでも、公演C、公演B の A席は1枚選べる", async () => {
    purchased(1, 1, 4);
    const { cookie } = await login(t.app);

    await expectConfirm(await selectAs(cookie, { selection: "3-6", quantity: "1" }), cookie);
    await expectConfirm(await selectAs(cookie, { selection: "2-4", quantity: "1" }), cookie);
  });

  it("TC-082 REQ-022-1 枚数 0、5、-1、abc、1.5、99999999999999999999 は M04、空は M03。選択・購入は記録されない", async () => {
    const { cookie } = await login(t.app);

    for (const quantity of ["0", "5", "-1", "abc", "1.5", "99999999999999999999"]) {
      await expectRejected(await selectAs(cookie, { selection: "1-1", quantity }), cookie, M04);
    }
    await expectRejected(await selectAs(cookie, { selection: "1-1", quantity: "" }), cookie, M03);
    expect(t.database.db.select().from(purchases).all()).toHaveLength(0);
  });

  it("TC-083 REQ-022-2 存在しない券種 1-999、存在しない公演 999-1、公演が異なる券種 1-3 は M04。選択・購入は記録されない", async () => {
    const { cookie } = await login(t.app);

    for (const selection of ["1-999", "999-1", "1-3"]) {
      await expectRejected(await selectAs(cookie, { selection, quantity: "1" }), cookie, M04);
    }
    expect(t.database.db.select().from(purchases).all()).toHaveLength(0);
  });

  it("TC-084 REQ-022-2 選択が空は M03、abc、1 は M04", async () => {
    const { cookie } = await login(t.app);

    await expectRejected(await selectAs(cookie, { selection: "", quantity: "1" }), cookie, M03);
    await expectRejected(await selectAs(cookie, { quantity: "1" }), cookie, M03);
    for (const selection of ["abc", "1"]) {
      await expectRejected(await selectAs(cookie, { selection, quantity: "1" }), cookie, M04);
    }
  });

  it("TC-085 REQ-026-1 存在しない購入トークンで確認画面を開くと、販売画面へ移る", async () => {
    const { cookie } = await login(t.app);

    for (const token of ["no-such-token", "A".repeat(43)]) {
      const res = await get(t.app, `/purchase/confirm/${token}`, cookie);
      expect(res.status).toBe(302);
      expect(res.headers.get("location")).toBe("/sales");
    }
  });

  it("TC-086 REQ-026-1 user2 が作った選択の購入トークンで、user1 が確認画面を開くと、販売画面へ移る(他のセッションの選択は表示しない)", async () => {
    const other = await select({ selection: "1-1", quantity: "2" }, 2);
    const location = other.res.headers.get("location") ?? "";
    expect(location).toMatch(CONFIRM_URL);
    const { cookie } = await login(t.app);

    const res = await get(t.app, location, cookie);

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/sales");
    expect((await get(t.app, location, other.cookie)).status).toBe(200);
  });

  it("TC-088 M05 で販売画面へ移った後、販売画面を再読込みすると、メッセージは表示されない(1回だけ表示)", async () => {
    const { cookie, res } = await select({ selection: "2-3", quantity: "1" });
    await expectRejected(res, cookie, M05(0));

    const { html } = await openSalesPage(t.app, cookie);

    expect(html).not.toMatch(ALL_MESSAGES);
    expect(html).not.toContain('role="alert"');
  });

  it("メッセージは、それを保存したセッションの販売画面にだけ表示する", async () => {
    await select({ selection: "2-3", quantity: "1" }, 1);
    const { cookie } = await login(t.app, "user2", "demo-pass-2");

    const { html } = await openSalesPage(t.app, cookie);

    expect(html).not.toMatch(ALL_MESSAGES);
  });
});

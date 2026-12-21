import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import BetterSqlite3 from "better-sqlite3";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../../src/app.js";
import { openDatabase, type Database } from "../../../src/db/client.js";
import { initializeDatabase } from "../../../src/db/init.js";
import * as schema from "../../../src/db/schema.js";
import { pendingPurchases, purchases, ticketTypes } from "../../../src/db/schema.js";
import { commitPurchase } from "../../../src/services/sales.js";
import { TEST_ITERATIONS, TEST_SECRET, login, openSalesPage, postForm, type TestApp } from "../helpers/app.js";

// 画面の文言はアーキテクチャ設計書 7.2 から直接書き写す
const M05 = (n: number) => `残席が不足しているため購入できません。(残席:${n}枚)`;
const M06 = (n: number) => `1つの公演で購入できるのは4枚までです。(購入済み:${n}枚)`;
const M11 = "エラーが発生しました。時間をおいて、もう一度お試しください。";

// 確定時の再確認・同時実行・ロールバック(アーキテクチャ設計書 5章、ADR-0004)。
// 複数の接続から同じ DB を使うため、インメモリではなく一時ファイルの DB を用いる
describe("購入の確定時の再確認と同時実行(アーキテクチャ設計書 5章)", () => {
  let dir: string;
  let path: string;
  let database: Database;
  let app: TestApp["app"];
  const clock = { now: 1_797_000_000_000 };

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "recheck-"));
    path = join(dir, "test.db");
    database = openDatabase(path);
    initializeDatabase(database.db, { iterations: TEST_ITERATIONS });
    app = createApp({ db: database.db, secret: TEST_SECRET, now: () => clock.now, iterations: TEST_ITERATIONS });
  });

  afterEach(() => {
    database.sqlite.close();
    rmSync(dir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  const loginAs = (user: number) => login(app, `user${user}`, `demo-pass-${user}`);

  // 選択を送って確認画面へ移り、購入トークンと CSRF トークンを返す
  async function openConfirm(cookie: string, selection: string, quantity: string) {
    const { csrfToken } = await openSalesPage(app, cookie);
    const res = await postForm(app, "/purchase/confirm", { selection, quantity, csrfToken }, cookie);
    return { purchaseToken: (res.headers.get("location") ?? "").split("/").at(-1) ?? "", csrfToken };
  }

  const commit = (cookie: string, confirm: { purchaseToken: string; csrfToken: string }) =>
    postForm(app, "/purchase/commit", confirm, cookie);

  async function buy(user: number, selection: string, quantity: string) {
    const { cookie } = await loginAs(user);
    return commit(cookie, await openConfirm(cookie, selection, quantity));
  }

  const remaining = (id: number) => database.db.select().from(ticketTypes).where(eq(ticketTypes.id, id)).get()?.remaining;
  const purchasesOf = (userId: number) => database.db.select().from(purchases).where(eq(purchases.userId, userId)).all();
  const pendingOf = (token: string) =>
    database.db.select().from(pendingPurchases).where(eq(pendingPurchases.purchaseToken, token)).get();

  // 販売画面へ戻り(303)、販売画面にメッセージを表示することを確かめる
  async function expectRejected(res: Response, cookie: string, message: string) {
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/sales");
    expect((await openSalesPage(app, cookie)).html).toContain(message);
  }

  it("TC-110 REQ-014-1 user1 が公演B の A席3枚の確認画面を表示した後に user2 が A席1枚を購入すると、user1 の確定は M05(残席:2枚)。選択は破棄される", async () => {
    const { cookie } = await loginAs(1);
    const confirm = await openConfirm(cookie, "2-4", "3");
    expect((await buy(2, "2-4", "1")).headers.get("location")).toBe("/purchase/complete");

    const res = await commit(cookie, confirm);

    await expectRejected(res, cookie, M05(2));
    expect(purchasesOf(1)).toHaveLength(0);
    expect(remaining(4)).toBe(2);
    expect(pendingOf(confirm.purchaseToken)).toBeUndefined();
  });

  it("TC-111 REQ-014-1 user1 が学生1枚の確認画面を表示した後に user2 が学生1枚を購入すると、user1 の確定は M05(残席:0枚)", async () => {
    const { cookie } = await loginAs(1);
    const confirm = await openConfirm(cookie, "2-5", "1");
    await buy(2, "2-5", "1");

    const res = await commit(cookie, confirm);

    await expectRejected(res, cookie, M05(0));
    expect(purchasesOf(1)).toHaveLength(0);
    expect(remaining(5)).toBe(0);
  });

  it("TC-112 REQ-014-2 1つのセッションで公演A の A席2枚と3枚の確認画面を開き、3枚を確定した後の2枚は M06(購入済み:3枚)", async () => {
    const { cookie } = await loginAs(1);
    const two = await openConfirm(cookie, "1-2", "2");
    const three = await openConfirm(cookie, "1-2", "3");

    expect((await commit(cookie, three)).headers.get("location")).toBe("/purchase/complete");
    const res = await commit(cookie, two);

    await expectRejected(res, cookie, M06(3));
    expect(purchasesOf(1).map((p) => p.quantity)).toEqual([3]);
    expect(remaining(2)).toBe(17);
    expect(pendingOf(two.purchaseToken)).toBeUndefined();
  });

  it("TC-113 REQ-015-1 学生(残席1)に2名が確定を同時に送ると、後の確定は先の確定が終わるまで始まらず、1件だけ成功し、もう1件は M05。残席は0", async () => {
    const first = await loginAs(1);
    const second = await loginAs(2);
    const token1 = (await openConfirm(first.cookie, "2-5", "1")).purchaseToken;
    const token2 = (await openConfirm(second.cookie, "2-5", "1")).purchaseToken;
    const input = (token: string, userId: number) => ({
      sessionIdHash: pendingOf(token)?.sessionIdHash ?? "",
      userId,
      purchaseToken: token,
      now: clock.now,
    });
    // 別のプロセスに当たる2つ目の接続。ロックを待たずに失敗させる
    const other = new BetterSqlite3(path, { timeout: 0 });
    const otherDb = drizzle({ client: other, schema });
    let concurrent: unknown = "not attempted";

    try {
      // user1 の確定が残席を読み取った後、書き込む前に、user2 の確定を2つ目の接続から割り込ませる
      const result1 = commitPurchase(database.db, input(token1, 1), {
        afterRead: () => {
          try {
            concurrent = commitPurchase(otherDb, input(token2, 2));
          } catch (error) {
            concurrent = error;
          }
        },
      });
      expect(concurrent).toMatchObject({ code: "SQLITE_BUSY" });
      expect(result1).toEqual({ ok: true });

      // user1 の確定が終わった後の user2 の確定は、残席の不足で確定しない
      expect(commitPurchase(otherDb, input(token2, 2))).toEqual({ ok: false, flash: { id: "M05", value: 0 } });
    } finally {
      other.close();
    }
    expect(remaining(5)).toBe(0);
    expect(database.db.select().from(purchases).all()).toHaveLength(1);
  });

  it("TC-114 REQ-015-1 公演B の A席(残席3)に3名が各2枚の確定を同時に送ると、1件だけ成功し、残席は1。負にならない", async () => {
    const sessions = [];
    for (const user of [1, 2, 3]) {
      const { cookie } = await loginAs(user);
      sessions.push({ cookie, confirm: await openConfirm(cookie, "2-4", "2") });
    }

    const results = await Promise.all(sessions.map(async ({ cookie, confirm }) => commit(cookie, confirm)));

    expect(results.map((r) => r.headers.get("location")).sort()).toEqual(["/purchase/complete", "/sales", "/sales"]);
    expect(remaining(4)).toBe(1);
    expect(database.db.select().from(purchases).all()).toHaveLength(1);
  });

  it("TC-115 REQ-015-2 user1 が公演A の券種で2枚・3枚の2つの選択を作り、確定を同時に送ると、1件だけ成功し、同一公演の累計は4以下", async () => {
    const { cookie } = await loginAs(1);
    const confirms = [await openConfirm(cookie, "1-1", "2"), await openConfirm(cookie, "1-2", "3")];

    const results = await Promise.all(confirms.map(async (confirm) => commit(cookie, confirm)));

    expect(results.map((r) => r.headers.get("location")).sort()).toEqual(["/purchase/complete", "/sales"]);
    const bought = purchasesOf(1).reduce((sum, p) => sum + p.quantity, 0);
    expect(bought).toBeLessThanOrEqual(4);
    expect(purchasesOf(1)).toHaveLength(1);
  });

  it("TC-122 REQ-105 購入の記録で DB の例外が起きると、500 で M11 のエラー画面を表示し、残席は減らず、購入も記録されない", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    database.sqlite.exec("CREATE TRIGGER fail_purchase BEFORE INSERT ON purchases BEGIN SELECT RAISE(ABORT, 'injected failure'); END;");
    const { cookie } = await loginAs(1);
    const confirm = await openConfirm(cookie, "1-2", "2");

    const res = await commit(cookie, confirm);

    expect(res.status).toBe(500);
    const html = await res.text();
    expect(html).toContain(M11);
    expect(html).toContain('href="/sales"');
    expect(html).not.toContain("injected failure");
    expect(remaining(2)).toBe(20);
    expect(database.db.select().from(purchases).all()).toHaveLength(0);
  });
});

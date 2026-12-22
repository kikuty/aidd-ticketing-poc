import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { pendingPurchases, shows, ticketTypes } from "../../../src/db/schema.js";
import { createTestApp, get, login, openSalesPage, postForm, type TestApp } from "../helpers/app.js";

// 出力のエスケープとセッションの終了時の後始末(テストケース一覧 9章)。既存の実装の動作を確かめる回帰テスト
describe("出力のエスケープとセッションの後始末(TC-140、149)", () => {
  let t: TestApp;

  beforeEach(() => {
    t = createTestApp();
  });

  afterEach(() => {
    t.database.sqlite.close();
  });

  const SCRIPT = "<script>alert(1)</script>";
  const ESCAPED = "&lt;script&gt;alert(1)&lt;/script&gt;";

  // 選択を送って確認画面へ移り、購入トークンと CSRF トークンを返す
  async function openConfirm(cookie: string, selection: string, quantity: string) {
    const { csrfToken } = await openSalesPage(t.app, cookie);
    const res = await postForm(t.app, "/purchase/confirm", { selection, quantity, csrfToken }, cookie);
    const location = res.headers.get("location") ?? "";
    return { purchaseToken: location.split("/").at(-1) ?? "", location, csrfToken };
  }

  function expectEscaped(html: string) {
    expect(html).toContain(`公演${ESCAPED}`);
    expect(html).toContain(`A席${ESCAPED}`);
    expect(html).not.toContain("<script");
  }

  // 公演名・券種名を登録する画面はない(管理画面は対象外)。初期データの誤りや DB の直接操作で不正な値が入った場合を、
  // DB を直接更新して模擬し、データの出所によらず出力時にエスケープすることを確かめる(格納型 XSS の防止)
  it("TC-140 REQ-104-1 公演名・券種名に script タグを含むデータを、販売画面・確認画面・購入履歴画面で文字として表示し、script 要素を生成しない", async () => {
    t.database.db.update(shows).set({ name: `公演${SCRIPT}` }).where(eq(shows.id, 1)).run();
    t.database.db.update(ticketTypes).set({ name: `A席${SCRIPT}` }).where(eq(ticketTypes.id, 2)).run();
    const { cookie } = await login(t.app);

    expectEscaped((await openSalesPage(t.app, cookie)).html);

    const { location, purchaseToken, csrfToken } = await openConfirm(cookie, "1-2", "1");
    const confirm = await get(t.app, location, cookie);
    expect(confirm.status).toBe(200);
    expectEscaped(await confirm.text());

    await postForm(t.app, "/purchase/commit", { purchaseToken, csrfToken }, cookie);
    const history = await get(t.app, "/history", cookie);
    expect(history.status).toBe(200);
    expectEscaped(await history.text());
  });

  it("TC-149 ログアウトで削除したセッションの選択(pending_purchases の行)も削除される", async () => {
    const { cookie } = await login(t.app);
    const { csrfToken } = await openConfirm(cookie, "1-2", "2");
    const other = await login(t.app, "user2", "demo-pass-2");
    await openConfirm(other.cookie, "1-1", "1");
    expect(t.database.db.select().from(pendingPurchases).all()).toHaveLength(2);

    const res = await postForm(t.app, "/logout", { csrfToken }, cookie);

    expect(res.status).toBe(303);
    expect(t.database.db.select().from(pendingPurchases).all()).toHaveLength(1);
  });

  it("TC-149 失効(最後の操作から5分を超えた)で削除したセッションの選択も削除される", async () => {
    const { cookie } = await login(t.app);
    await openConfirm(cookie, "1-2", "2");
    t.clock.now += 300_001;

    const res = await get(t.app, "/sales", cookie);

    expect(res.headers.get("location")).toBe("/login");
    expect(t.database.db.select().from(pendingPurchases).all()).toHaveLength(0);
  });
});

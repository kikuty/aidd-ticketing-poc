import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { purchases, shows } from "../../../src/db/schema.js";
import { createTestApp, get, login, openSalesPage, postForm, type TestApp } from "../helpers/app.js";

// 画面の文言はアーキテクチャ設計書 7.2 から直接書き写す
const M07 = "購入履歴はありません。";

// 購入履歴画面の表の行(<tbody> の <tr>)を、セルの文字列の配列として取り出す
const rowsOf = (html: string): string[][] => {
  const body = /<tbody>([\s\S]*?)<\/tbody>/.exec(html)?.[1] ?? "";
  return [...body.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((row) => [...(row[1] ?? "").matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((cell) => cell[1] ?? ""));
};

describe("購入履歴画面(アーキテクチャ設計書 3章、4章 R11)", () => {
  let t: TestApp;

  beforeEach(() => {
    t = createTestApp();
  });

  afterEach(() => {
    t.database.sqlite.close();
  });

  // 購入を直接登録する(購入日時はテストの時刻)
  function purchase(id: number, userId: number, ticketTypeId: number, quantity: number, unitPrice: number, purchasedAt = t.clock.now) {
    t.database.db
      .insert(purchases)
      .values({ id, userId, ticketTypeId, quantity, unitPrice, totalPrice: unitPrice * quantity, purchasedAt, purchaseToken: String(id).padStart(32, "0") })
      .run();
  }

  async function historyOf(user: number, path = "/history") {
    const { cookie } = await login(t.app, `user${user}`, `demo-pass-${user}`);
    const res = await get(t.app, path, cookie);
    return { res, html: await res.text() };
  }

  it("TC-131 REQ-019-1 購入のない user2、user3 が購入履歴画面を開くと、M07 が表示される", async () => {
    for (const user of [2, 3]) {
      const { res, html } = await historyOf(user);
      expect(res.status).toBe(200);
      expect(html).toContain(M07);
      expect(rowsOf(html)).toEqual([]);
    }
  });

  it("REQ-019-2 購入日時(日本時間、秒なし)、公演、券種、枚数、合計金額を表示し、ヘッダーの購入履歴を現在の画面として示す", async () => {
    purchase(1, 1, 1, 2, 25000, 1_797_000_000_000);

    const { html } = await historyOf(1);

    expect(rowsOf(html)).toEqual([["2026年12月11日 23:40", "公演A", "S席", "2枚", "50,000円"]]);
    expect(html).not.toContain(M07);
    expect(html).toMatch(/<a href="\/history" aria-current="page"/);
    expect(html).toMatch(/<a href="\/sales"[^>]*>販売画面へ戻る<\/a>/);
  });

  it("TC-133 REQ-019-2 同じ時刻に2件購入した場合は、購入 ID の降順で表示される", async () => {
    purchase(1, 1, 1, 1, 25000);
    purchase(2, 1, 6, 1, 4000);

    const { html } = await historyOf(1);

    expect(rowsOf(html).map((row) => row[1])).toEqual(["公演C", "公演A"]);
  });

  it("TC-134 REQ-020-1 user1 と user2 がそれぞれ購入した後、各自の購入だけが表示され、user3 は M07", async () => {
    purchase(1, 1, 1, 1, 25000);
    purchase(2, 2, 4, 3, 5500);

    expect(rowsOf((await historyOf(1)).html).map((row) => row.slice(1))).toEqual([["公演A", "S席", "1枚", "25,000円"]]);
    expect(rowsOf((await historyOf(2)).html).map((row) => row.slice(1))).toEqual([["公演B", "A席", "3枚", "16,500円"]]);
    expect((await historyOf(3)).html).toContain(M07);
  });

  it("TC-135 REQ-020-2 user1 が URL を改変して user2 の購入を指定しても、user1 の購入だけが表示される(パス付きは 404)", async () => {
    purchase(1, 1, 1, 1, 25000);
    purchase(2, 2, 4, 3, 5500);

    for (const path of ["/history?userId=2", "/history?id=2", "/history?userId=2&id=2"]) {
      const { res, html } = await historyOf(1, path);
      expect(res.status).toBe(200);
      expect(rowsOf(html).map((row) => row[1])).toEqual(["公演A"]);
    }
    expect((await historyOf(1, "/history/2")).res.status).toBe(404);
  });

  it("REQ-003 未ログインで購入履歴画面を開くと、ログイン画面へ移る", async () => {
    const res = await get(t.app, "/history");

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/login");
  });

  it("REQ-104 公演名の <script> 等は、エスケープして表示する", async () => {
    t.database.db.update(shows).set({ name: `<script>alert(1)</script>` }).where(eq(shows.id, 1)).run();
    purchase(1, 1, 1, 1, 25000);

    const { html } = await historyOf(1);

    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("<script");
  });

  it("TC-109 REQ-013-3 公演C の招待を1枚確定すると、購入履歴に 0円 で表示される", async () => {
    const { cookie } = await login(t.app);
    const { csrfToken } = await openSalesPage(t.app, cookie);
    const confirm = await postForm(t.app, "/purchase/confirm", { selection: "3-7", quantity: "1", csrfToken }, cookie);
    const purchaseToken = (confirm.headers.get("location") ?? "").split("/").at(-1) ?? "";
    await postForm(t.app, "/purchase/commit", { purchaseToken, csrfToken }, cookie);

    const html = await (await get(t.app, "/history", cookie)).text();

    expect(rowsOf(html).map((row) => row.slice(1))).toEqual([["公演C", "招待", "1枚", "0円"]]);
  });
});

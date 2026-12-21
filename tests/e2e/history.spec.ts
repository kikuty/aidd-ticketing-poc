import { expect, test, type Page } from "@playwright/test";
import { resetDatabase } from "./helpers/db.js";

// 購入履歴の E2E(テストケース一覧 8章)。各テストの前と最後に DB を初期データの状態に戻す
async function choose(page: Page, show: string, type: RegExp, quantity: string) {
  await page.goto("/sales");
  await page.getByRole("group", { name: show }).getByLabel(type).check();
  await page.getByLabel("枚数").selectOption(quantity);
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await expect(page).toHaveURL(/\/purchase\/confirm\/[0-9a-f]{32}$/);
}

async function buy(page: Page, show: string, type: RegExp, quantity: string) {
  await choose(page, show, type, quantity);
  const button = page.getByRole("button", { name: "購入を確定する" });
  await expect(button).toBeVisible();
  await button.click();
  await expect(page).toHaveURL(/\/purchase\/complete$/);
}

// ヘッダーの購入履歴へのリンクで購入履歴画面を開く
async function openHistory(page: Page) {
  const link = page.getByRole("banner").getByRole("link", { name: "購入履歴" });
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/\/history$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("購入履歴");
}

test.describe("購入履歴", () => {
  test.beforeEach(async ({ page }) => {
    resetDatabase();
    await page.goto("/login");
    await page.getByLabel("ユーザーID").fill("user1");
    await page.getByLabel("パスワード").fill("demo-pass-1");
    await page.getByRole("button", { name: "ログイン" }).click();
    await expect(page).toHaveURL(/\/sales$/);
  });

  test.afterAll(() => {
    resetDatabase();
  });

  test("TC-130 REQ-019-1 購入のない user1 が購入履歴画面を開くと、M07 が表示される", async ({ page }) => {
    await openHistory(page);

    await expect(page.getByText("購入履歴はありません。")).toBeVisible();
  });

  test("TC-132 REQ-019-2 公演A の S席1枚、続いて公演C の招待2枚を購入すると、公演C、公演A の順に購入日時とともに表示される", async ({ page }) => {
    await buy(page, "公演A", /S席/, "1");
    await buy(page, "公演C", /招待/, "2");

    await openHistory(page);

    const rows = page.getByRole("table").locator("tbody tr");
    await expect(rows).toHaveCount(2);
    const expected = [["公演C", "招待", "2枚", "0円"], ["公演A", "S席", "1枚", "25,000円"]];
    for (const [i, cells] of expected.entries()) {
      await expect(rows.nth(i).locator("td").first()).toHaveText(/^\d{4}年\d{1,2}月\d{1,2}日 \d{2}:\d{2}$/);
      await expect(rows.nth(i).locator("td").nth(1)).toHaveText(cells[0] ?? "");
      await expect(rows.nth(i).locator("td").nth(2)).toHaveText(cells[1] ?? "");
      await expect(rows.nth(i).locator("td").nth(3)).toHaveText(cells[2] ?? "");
      await expect(rows.nth(i).locator("td").nth(4)).toHaveText(cells[3] ?? "");
    }
  });

  test("TC-137 REQ-027-1 確認画面でヘッダーの購入履歴へのリンクを押すと、購入履歴画面が表示され、購入は記録されず、残席は変わらない", async ({ page }) => {
    await choose(page, "公演A", /A席/, "2");

    await openHistory(page);

    await expect(page.getByText("購入履歴はありません。")).toBeVisible();
    await page.goto("/sales");
    await expect(page.getByRole("group", { name: "公演A" }).locator("label").nth(1)).toContainText("残り20席");
  });
});

import { expect, test, type Page } from "@playwright/test";
import { resetDatabase } from "./helpers/db.js";

// 確定時の再確認の E2E(テストケース一覧 7章)。各テストの前と最後に DB を初期データの状態に戻す
async function choose(page: Page, show: string, type: RegExp, quantity: string) {
  await page.goto("/sales");
  await page.getByRole("group", { name: show }).getByLabel(type).check();
  await page.getByLabel("枚数").selectOption(quantity);
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await expect(page).toHaveURL(/\/purchase\/confirm\/[0-9a-f]{32}$/);
}

async function pressCommit(page: Page) {
  const button = page.getByRole("button", { name: "購入を確定する" });
  await expect(button).toBeVisible();
  await button.click();
}

test.describe("購入の確定時の再確認", () => {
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

  test("TC-112 REQ-014-2 2つのタブで公演A の A席2枚と3枚の確認画面を開き、3枚を確定した後に2枚を確定すると、販売画面に M06(購入済み:3枚)", async ({ page, context }) => {
    const second = await context.newPage();
    await choose(page, "公演A", /A席/, "2");
    await choose(second, "公演A", /A席/, "3");

    await pressCommit(second);
    await expect(second).toHaveURL(/\/purchase\/complete$/);
    await pressCommit(page);

    await expect(page).toHaveURL(/\/sales$/);
    await expect(page.getByRole("alert")).toContainText("1つの公演で購入できるのは4枚までです。(購入済み:3枚)");
    await expect(page.getByRole("group", { name: "公演A" }).locator("label").nth(1)).toContainText("残り17席");
  });
});

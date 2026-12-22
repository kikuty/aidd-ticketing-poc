import { expect, test, type Page } from "@playwright/test";
import { resetDatabase } from "./helpers/db.js";

// ログアウト後の画面と共通のヘッダーの E2E(テストケース一覧 5章・8章)。購入を確定するテストがあるため、
// 各テストの前と最後に DB を初期データの状態に戻す
async function loginAs(page: Page) {
  await page.goto("/login");
  await page.getByLabel("ユーザーID").fill("user1");
  await page.getByLabel("パスワード").fill("demo-pass-1");
  await page.getByRole("button", { name: "ログイン" }).click();
  await expect(page).toHaveURL(/\/sales$/);
}

async function logout(page: Page) {
  const button = page.getByRole("banner").getByRole("button", { name: "ログアウト" });
  await expect(button).toBeVisible();
  await button.click();
  await expect(page).toHaveURL(/\/login$/);
}

// 公演A の A席を1枚選んで確認画面へ移り、その URL を返す
async function openConfirm(page: Page) {
  await page.getByRole("group", { name: "公演A" }).getByLabel(/A席/).check();
  await page.getByLabel("枚数").selectOption("1");
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await expect(page).toHaveURL(/\/purchase\/confirm\/[0-9a-f]{32}$/);
  return page.url();
}

async function expectLoginPage(page: Page) {
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("ログイン");
}

async function expectHeader(page: Page) {
  const header = page.getByRole("banner");
  await expect(header).toContainText("ログイン中:user1");
  await expect(header.getByRole("link", { name: "購入履歴" })).toBeVisible();
  await expect(header.getByRole("button", { name: "ログアウト" })).toBeVisible();
}

test.describe("ログアウト後の画面と共通のヘッダー", () => {
  test.beforeEach(async ({ page }) => {
    resetDatabase();
    await loginAs(page);
  });

  test.afterAll(() => {
    resetDatabase();
  });

  test("TC-055 REQ-005-2 ログアウトの後に、販売画面・購入履歴画面・確認画面・完了画面の URL を開くと、いずれもログイン画面が表示される", async ({ page }) => {
    const confirmUrl = await openConfirm(page);
    await logout(page);

    for (const url of ["/sales", "/history", confirmUrl, "/purchase/complete"]) {
      await page.goto(url);
      await expectLoginPage(page);
    }
  });

  test("TC-057 REQ-025-1 ログアウトの後にブラウザの戻る操作をしても、販売画面・購入履歴画面の内容が表示されない", async ({ page }) => {
    await page.goto("/history");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("購入履歴");
    await logout(page);

    await page.goBack();
    await expectLoginPage(page);
    await expect(page.getByRole("heading", { name: "購入履歴" })).toHaveCount(0);

    await page.goBack();
    await expectLoginPage(page);
    await expect(page.getByRole("heading", { name: "チケットを選ぶ" })).toHaveCount(0);
  });

  test("TC-136 REQ-027-1 販売画面・確認画面・完了画面・購入履歴画面・エラー画面のヘッダーに、user1、購入履歴へのリンク、ログアウトのボタンが表示される", async ({ page }) => {
    await expectHeader(page);

    await openConfirm(page);
    await expectHeader(page);

    const commit = page.getByRole("button", { name: "購入を確定する" });
    await expect(commit).toBeVisible();
    await commit.click();
    await expect(page).toHaveURL(/\/purchase\/complete$/);
    await expectHeader(page);

    await page.goto("/history");
    await expectHeader(page);

    const res = await page.goto("/no-such-page");
    expect(res?.status()).toBe(404);
    await expectHeader(page);
  });
});

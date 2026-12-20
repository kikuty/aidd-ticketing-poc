import { expect, test } from "@playwright/test";

// ログイン・ログアウトの E2E(テストケース一覧 5章)。DB は起動の前に初期データの状態に戻す(playwright.config.ts)
// 画面の文言はアーキテクチャ設計書 7.2 から直接書き写す
const M01 = "ユーザーIDまたはパスワードが正しくありません。";

test.describe("ログイン・ログアウト", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
  });

  test("TC-040 REQ-001-1 user1 / demo-pass-1 でログインすると、販売画面が表示される", async ({ page }) => {
    await page.getByLabel("ユーザーID").fill("user1");
    await page.getByLabel("パスワード").fill("demo-pass-1");
    await page.getByRole("button", { name: "ログイン" }).click();

    await expect(page).toHaveURL(/\/sales$/);
    await expect(page.getByRole("banner")).toContainText("ログイン中:user1");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("チケットを選ぶ");
  });

  test("TC-043 REQ-002-1 user1 / wrong-pass でログインすると、ログイン画面のまま M01 が表示される", async ({ page }) => {
    await page.getByLabel("ユーザーID").fill("user1");
    await page.getByLabel("パスワード").fill("wrong-pass");
    await page.getByRole("button", { name: "ログイン" }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("alert")).toContainText(M01);
  });

  test("TC-054 REQ-005-1 販売画面のヘッダーでログアウトすると、ログイン画面が表示される", async ({ page }) => {
    await page.getByLabel("ユーザーID").fill("user1");
    await page.getByLabel("パスワード").fill("demo-pass-1");
    await page.getByRole("button", { name: "ログイン" }).click();
    await expect(page).toHaveURL(/\/sales$/);

    const logout = page.getByRole("banner").getByRole("button", { name: "ログアウト" });
    await expect(logout).toBeVisible();
    await logout.click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("ログイン");
  });
});

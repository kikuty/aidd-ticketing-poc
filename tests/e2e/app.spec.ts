import { expect, test } from "@playwright/test";

// Issue 1 のひな形のテスト。起動したアプリケーションを Chromium で表示できることを確かめる
test("トップページを表示できる", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("チケット発券システム");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("チケット発券システム");
});

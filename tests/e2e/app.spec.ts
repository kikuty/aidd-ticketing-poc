import { expect, test } from "@playwright/test";

// 起動したアプリケーションを Chromium で表示できることを確かめる。
// 未ログインで GET / を開くとログイン画面へ移る(TC-053)。画面ごとの E2E は Issue 4 の後続の PR で追加する
test("未ログインでトップページを開くとログイン画面を表示する", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page).toHaveTitle("ログイン - チケット発券システム");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("ログイン");
});

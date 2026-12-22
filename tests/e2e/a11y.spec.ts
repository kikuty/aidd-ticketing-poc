import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { resetDatabase } from "./helpers/db.js";

// アクセシビリティの機械チェック(DS-930 2.4 B ④、要件定義書 6章)。axe-core で、WCAG 2.1 の A・AA の規則に
// 違反がないことを、全画面(ログイン、販売、確認、完了、購入履歴、エラー)で確かめる。
// 購入を確定するテストがあるため、各テストの前と最後に DB を初期データの状態に戻す
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function expectNoViolations(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  // 違反があれば、規則の ID と該当する要素を表示する
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

async function loginAs(page: Page) {
  await page.goto("/login");
  await page.getByLabel("ユーザーID").fill("user1");
  await page.getByLabel("パスワード").fill("demo-pass-1");
  await page.getByRole("button", { name: "ログイン" }).click();
  await expect(page).toHaveURL(/\/sales$/);
}

test.describe("アクセシビリティの機械チェック(REQ-107)", () => {
  test.beforeEach(() => resetDatabase());
  test.afterAll(() => resetDatabase());

  test("REQ-107 ログイン画面と、ログインの失敗のメッセージを表示した画面に、WCAG 2.1 AA の違反がない", async ({ page }) => {
    await page.goto("/login");
    await expectNoViolations(page);

    await page.getByLabel("ユーザーID").fill("user1");
    await page.getByLabel("パスワード").fill("wrong-pass");
    await page.getByRole("button", { name: "ログイン" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expectNoViolations(page);
  });

  test("REQ-107 販売画面・確認画面・完了画面・購入履歴画面に、WCAG 2.1 AA の違反がない", async ({ page }) => {
    await loginAs(page);
    await expectNoViolations(page);

    await page.getByRole("group", { name: "公演A" }).getByLabel(/A席/).check();
    await page.getByLabel("枚数").selectOption("1");
    await page.getByRole("button", { name: "確認へ進む" }).click();
    await expect(page).toHaveURL(/\/purchase\/confirm\/[0-9a-f]{32}$/);
    await expectNoViolations(page);

    await page.getByRole("button", { name: "購入を確定する" }).click();
    await expect(page).toHaveURL(/\/purchase\/complete$/);
    await expectNoViolations(page);

    await page.getByRole("banner").getByRole("link", { name: "購入履歴" }).click();
    await expect(page).toHaveURL(/\/history$/);
    await expectNoViolations(page);
  });

  test("REQ-107 入力の誤りのメッセージを表示した販売画面と、エラー画面に、WCAG 2.1 AA の違反がない", async ({ page }) => {
    await loginAs(page);
    await page.getByRole("button", { name: "確認へ進む" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expectNoViolations(page);

    await page.goto("/no-such-page");
    await expectNoViolations(page);
  });
});

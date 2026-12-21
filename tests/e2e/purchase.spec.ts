import { expect, test, type Page } from "@playwright/test";

// 確認画面の E2E(テストケース一覧 7章)。購入は確定しないため、残席は変わらない
async function loginAs(page: Page, user = "user1", password = "demo-pass-1") {
  await page.goto("/login");
  await page.getByLabel("ユーザーID").fill(user);
  await page.getByLabel("パスワード").fill(password);
  await page.getByRole("button", { name: "ログイン" }).click();
  await expect(page).toHaveURL(/\/sales$/);
}

async function choose(page: Page, show: string, type: RegExp, quantity: string) {
  await page.getByRole("group", { name: show }).getByLabel(type).check();
  await page.getByLabel("枚数").selectOption(quantity);
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await expect(page).toHaveURL(/\/purchase\/confirm\/[0-9a-f]{32}$/);
}

// 確認画面の「項目名」に対応する値
const valueOf = (page: Page, term: string) => page.locator("dt", { hasText: term }).locator("xpath=following-sibling::dd[1]");

test.describe("確認画面", () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
  });

  test("TC-100 REQ-011-1 公演A の S席を4枚選ぶと、確認画面に 公演A、S席、4枚、「25,000円 × 4枚」、100,000円", async ({ page }) => {
    await choose(page, "公演A", /S席/, "4");

    await expect(valueOf(page, "公演")).toHaveText("公演A");
    await expect(valueOf(page, "券種")).toHaveText("S席");
    await expect(valueOf(page, "枚数")).toHaveText("4枚");
    await expect(page.locator("main")).toContainText("25,000円 × 4枚");
    await expect(page.locator("main")).toContainText("100,000円");
  });

  test("TC-102 REQ-011-2 公演C の招待を2枚選ぶと、合計 0円", async ({ page }) => {
    await choose(page, "公演C", /招待/, "2");

    await expect(page.locator("main")).toContainText("0円 × 2枚");
    await expect(page.locator(".total-amount")).toHaveText("0円");
  });

  test("TC-103 REQ-012-1 確認画面で戻ると、販売画面が表示され、選択は初期状態。残席は変わらない", async ({ page }) => {
    await choose(page, "公演A", /A席/, "2");

    const back = page.getByRole("button", { name: "戻る" });
    await expect(back).toBeVisible();
    await back.click();

    await expect(page).toHaveURL(/\/sales$/);
    await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
    await expect(page.getByLabel("枚数")).toHaveValue("");
    await expect(page.getByRole("group", { name: "公演A" }).locator("label").nth(1)).toContainText("残り20席");
  });

  test("TC-138 REQ-005-1 確認画面でヘッダーのログアウトを押すと、ログイン画面が表示される。購入は記録されない", async ({ page }) => {
    await choose(page, "公演A", /S席/, "1");

    await page.getByRole("banner").getByRole("button", { name: "ログアウト" }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("ログイン");
    await loginAs(page);
    await expect(page.getByRole("group", { name: "公演A" }).locator("label").first()).toContainText("残り10席");
  });
});

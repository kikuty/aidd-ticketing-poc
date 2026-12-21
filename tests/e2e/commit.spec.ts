import { expect, test, type Page } from "@playwright/test";
import { resetDatabase } from "./helpers/db.js";

// 購入の確定と完了画面の E2E(テストケース一覧 7章)。各テストの前に DB を初期データの状態に戻し、
// 最後にも戻して、他のテストの期待値(初期データの残席)に影響しないようにする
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

// 確認画面の「購入を確定する」を押し、完了画面が表示されることを確かめる
async function commit(page: Page) {
  const button = page.getByRole("button", { name: "購入を確定する" });
  await expect(button).toBeVisible();
  await button.click();
  await expectComplete(page);
}

async function expectComplete(page: Page) {
  await expect(page).toHaveURL(/\/purchase\/complete$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("購入が完了しました。");
}

// 販売画面の公演の n 番目(0から)の券種の表示
const ticket = (page: Page, show: string, n: number) => page.getByRole("group", { name: show }).locator("label").nth(n);

test.describe("購入の確定と完了画面", () => {
  test.beforeEach(async ({ page }) => {
    resetDatabase();
    await loginAs(page);
  });

  test.afterAll(() => {
    resetDatabase();
  });

  test("TC-106 REQ-013-1 公演A の A席を2枚選び「購入を確定する」と、完了画面が表示され、販売画面の A席の残席が18", async ({ page }) => {
    await choose(page, "公演A", /A席/, "2");

    await commit(page);

    await page.goto("/sales");
    await expect(ticket(page, "公演A", 1)).toContainText("残り18席");
  });

  test("TC-104 REQ-012-1 確認画面で戻った後に、選び直して購入すると、完了画面が表示される", async ({ page }) => {
    await choose(page, "公演A", /S席/, "2");
    const back = page.getByRole("button", { name: "戻る" });
    await expect(back).toBeVisible();
    await back.click();
    await expect(page).toHaveURL(/\/sales$/);

    await choose(page, "公演A", /A席/, "1");
    await commit(page);

    await page.goto("/sales");
    await expect(ticket(page, "公演A", 0)).toContainText("残り10席");
    await expect(ticket(page, "公演A", 1)).toContainText("残り19席");
  });

  test("TC-108 REQ-013-2 公演B の学生を1枚、A席を3枚購入すると、販売画面で両方が「売り切れ」", async ({ page }) => {
    await choose(page, "公演B", /学生/, "1");
    await commit(page);
    await page.goto("/sales");
    await choose(page, "公演B", /A席/, "3");
    await commit(page);

    await page.goto("/sales");
    for (const [n, type] of [[1, /A席/], [2, /学生/]] as const) {
      await expect(ticket(page, "公演B", n)).toContainText("売り切れ");
      await expect(page.getByRole("group", { name: "公演B" }).getByRole("radio", { name: type })).toBeDisabled();
    }
  });

  test("TC-116 REQ-016-1 確認画面で「購入を確定する」を素早く2回押すと、完了画面が表示され、残席は1回分だけ減る", async ({ page }) => {
    await choose(page, "公演A", /A席/, "2");
    const button = page.getByRole("button", { name: "購入を確定する" });
    await expect(button).toBeVisible();

    await button.dblclick();

    await expectComplete(page);
    await page.goto("/sales");
    await expect(ticket(page, "公演A", 1)).toContainText("残り18席");
  });

  test("TC-117 REQ-016-2 完了画面を再読込みしても、完了画面が表示され、購入は増えない", async ({ page }) => {
    await choose(page, "公演A", /A席/, "2");
    await commit(page);

    await page.reload();

    await expectComplete(page);
    await page.goto("/sales");
    await expect(ticket(page, "公演A", 1)).toContainText("残り18席");
  });

  test("TC-118 REQ-016-2 完了の後にブラウザの戻る操作をし、確認画面が表示された場合に再度確定しても、購入は増えない", async ({ page }) => {
    await choose(page, "公演A", /A席/, "2");
    await commit(page);

    await page.goBack();

    // 選択は確定時に破棄されるため、通常は確認画面の URL から販売画面へ移る。ブラウザが確認画面を保持して表示した場合は、再度確定する
    const button = page.getByRole("button", { name: "購入を確定する" });
    if (await button.isVisible()) await button.click();
    await page.goto("/sales");
    await expect(ticket(page, "公演A", 1)).toContainText("残り18席");
  });

  test("TC-121 REQ-018-1 完了画面に M10 が表示され、販売画面へ戻るリンクで販売画面へ移る", async ({ page }) => {
    await choose(page, "公演C", /一般/, "1");
    await commit(page);

    await page.getByRole("link", { name: "販売画面へ戻る" }).click();

    await expect(page).toHaveURL(/\/sales$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("チケットを選ぶ");
  });
});

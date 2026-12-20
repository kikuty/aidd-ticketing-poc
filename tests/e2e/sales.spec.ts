import { expect, test } from "@playwright/test";

// 販売画面の E2E(テストケース一覧 6章)。期待値は要件定義書7章から直接書き写す
const SHOWS = [
  { name: "公演A", types: [["S席", "25,000円", "残り10席"], ["A席", "6,000円", "残り20席"]] },
  { name: "公演B", types: [["S席", "8,000円", "売り切れ"], ["A席", "5,500円", "残り3席"], ["学生", "3,000円", "残り1席"]] },
  { name: "公演C", types: [["一般", "4,000円", "残り50席"], ["招待", "0円", "残り5席"]] },
];

test.describe("販売画面", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("ユーザーID").fill("user1");
    await page.getByLabel("パスワード").fill("demo-pass-1");
    await page.getByRole("button", { name: "ログイン" }).click();
    await expect(page).toHaveURL(/\/sales$/);
  });

  test("TC-070 REQ-007-1 公演A〜C、各券種の料金・残席が、表示順に表示される", async ({ page }) => {
    const groups = page.getByRole("group");
    await expect(groups).toHaveCount(SHOWS.length);

    for (const [i, show] of SHOWS.entries()) {
      const group = groups.nth(i);
      await expect(group.locator("legend")).toHaveText(show.name);
      const radios = group.getByRole("radio");
      await expect(radios).toHaveCount(show.types.length);
      for (const [j, texts] of show.types.entries()) {
        for (const text of texts) {
          await expect(group.locator("label").nth(j)).toContainText(text);
        }
      }
    }
  });

  test("TC-071 REQ-008-1 REQ-107-3 公演B の S席は「売り切れ」と文字で表示され、ラジオボタンが選択できない", async ({ page }) => {
    const soldOut = page.getByRole("group", { name: "公演B" }).getByRole("radio", { name: /S席/ });

    await expect(soldOut).toBeDisabled();
    await expect(page.getByRole("group", { name: "公演B" }).locator("label").first()).toContainText("売り切れ");
  });

  test("TC-089 REQ-107-1 ラベルで、販売画面のラジオボタン・枚数を特定できる", async ({ page }) => {
    // ログイン画面のユーザーID・パスワードは、beforeEach でラベル(getByLabel)により特定して入力している
    const radio = page.getByRole("group", { name: "公演A" }).getByLabel(/A席/);
    await expect(radio).toBeVisible();
    await radio.check();
    await expect(radio).toBeChecked();

    const quantity = page.getByLabel("枚数");
    await expect(quantity).toBeVisible();
    await quantity.selectOption("2");
    await expect(quantity).toHaveValue("2");
  });
});

// 選択と確認画面への遷移の E2E(テストケース一覧 6章)。購入は確定しないため、残席は変わらない
const M05 = (n: number) => `残席が不足しているため購入できません。(残席:${n}枚)`;

test.describe("販売画面の選択", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("ユーザーID").fill("user1");
    await page.getByLabel("パスワード").fill("demo-pass-1");
    await page.getByRole("button", { name: "ログイン" }).click();
    await expect(page).toHaveURL(/\/sales$/);
  });

  async function choose(page: import("@playwright/test").Page, show: string, type: RegExp, quantity: string) {
    await page.getByRole("group", { name: show }).getByLabel(type).check();
    await page.getByLabel("枚数").selectOption(quantity);
    await page.getByRole("button", { name: "確認へ進む" }).click();
  }

  test("TC-073 REQ-009-1 公演A の A席を1枚、4枚選んで確認へ進むと、確認画面が表示される", async ({ page }) => {
    for (const quantity of ["1", "4"]) {
      await page.goto("/sales");
      await choose(page, "公演A", /A席/, quantity);

      await expect(page).toHaveURL(/\/purchase\/confirm\/[A-Za-z0-9_-]{43}$/);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("購入内容の確認");
    }
  });

  test("TC-075 TC-090 REQ-010-1 REQ-107-3 公演B の A席(残席3)を4枚、学生(残席1)を2枚選ぶと、販売画面に M05(残席:3枚)、M05(残席:1枚)が文字で表示される", async ({ page }) => {
    await choose(page, "公演B", /A席/, "4");
    await expect(page).toHaveURL(/\/sales$/);
    await expect(page.getByRole("alert")).toContainText(M05(3));

    await choose(page, "公演B", /学生/, "2");
    await expect(page).toHaveURL(/\/sales$/);
    await expect(page.getByRole("alert")).toContainText(M05(1));
  });

  test("TC-076 REQ-010-2 公演B の A席を3枚選ぶと、確認画面が表示される", async ({ page }) => {
    await choose(page, "公演B", /A席/, "3");

    await expect(page).toHaveURL(/\/purchase\/confirm\/[A-Za-z0-9_-]{43}$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("購入内容の確認");
  });
});

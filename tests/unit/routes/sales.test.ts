import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { shows } from "../../../src/db/schema.js";
import { createTestApp, login, openSalesPage, type TestApp } from "../helpers/app.js";

// 販売画面の選択のフォーム(<form> 要素)の部分を取り出す
const formOf = (html: string) => /<form method="post" action="\/purchase\/confirm">[\s\S]*?<\/form>/.exec(html)?.[0] ?? "";
const radios = (html: string) => html.match(/<input[^>]*type="radio"[^>]*>/g) ?? [];
const SELECTIONS = ["1-1", "1-2", "2-3", "2-4", "2-5", "3-6", "3-7"];

describe("販売画面(アーキテクチャ設計書 3章、4章 R5)", () => {
  let t: TestApp;

  beforeEach(() => {
    t = createTestApp();
  });

  afterEach(() => {
    t.database.sqlite.close();
  });

  it("TC-021 REQ-104-1 公演名の <script> 等は、エスケープして出力し、script 要素を生成しない", async () => {
    t.database.db.update(shows).set({ name: `<script>alert(1)</script>&"'` }).where(eq(shows.id, 1)).run();
    const { cookie } = await login(t.app);

    const { html } = await openSalesPage(t.app, cookie);

    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;&amp;&quot;&#39;");
    expect(html).not.toContain("<script");
  });

  it("REQ-007-1 公演ごとのグループに、券種・料金・残席を表示する", async () => {
    const { html } = await openSalesPage(t.app, (await login(t.app)).cookie);
    const form = formOf(html);

    expect(form.match(/<legend>([^<]+)<\/legend>/g)).toEqual(["<legend>公演A</legend>", "<legend>公演B</legend>", "<legend>公演C</legend>"]);
    for (const text of ["25,000円", "残り10席", "6,000円", "残り20席", "5,500円", "残り3席", "3,000円", "残り1席", "4,000円", "残り50席", "0円", "残り5席"]) {
      expect(form).toContain(text);
    }
  });

  it("REQ-008-1 REQ-107-3 残席0の券種は「売り切れ」と文字で示し、ラジオボタンを disabled にする", async () => {
    const { html } = await openSalesPage(t.app, (await login(t.app)).cookie);
    const form = formOf(html);
    const disabled = radios(form).filter((input) => /\sdisabled(?:[\s=>]|$)/.test(input));

    expect(form).toContain("売り切れ");
    expect(form).not.toContain("残り0席");
    expect(disabled).toHaveLength(1);
    expect(disabled[0]).toContain('value="2-3"');
  });

  it("REQ-022-2 REQ-107-1 ラジオボタンの値は「公演 ID-券種 ID」とし、各ラジオボタンと枚数に label 要素を関連付ける。初期状態では券種を選ばない", async () => {
    const { html, csrfToken } = await openSalesPage(t.app, (await login(t.app)).cookie);
    const form = formOf(html);

    expect(radios(form).map((input) => /value="([^"]+)"/.exec(input)?.[1])).toEqual(SELECTIONS);
    for (const input of radios(form)) {
      expect(input).toContain('name="selection"');
      expect(input).not.toMatch(/\schecked/);
      const id = /id="([^"]+)"/.exec(input)?.[1] ?? "(なし)";
      expect(form).toContain(`<label for="${id}"`);
    }
    expect(form).toMatch(/<label for="quantity">枚数<\/label>/);
    expect(form).toMatch(/<select id="quantity" name="quantity">/);
    expect(form.match(/<option value="([^"]*)"/g)).toEqual(['<option value=""', '<option value="1"', '<option value="2"', '<option value="3"', '<option value="4"']);
    expect(form).toContain(`name="csrfToken" value="${csrfToken}"`);
  });
});

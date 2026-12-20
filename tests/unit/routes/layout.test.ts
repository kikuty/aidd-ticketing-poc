import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestApp, get, login, openLoginPage, openSalesPage, postForm, type TestApp } from "../helpers/app.js";

// ログイン後の画面の共通のヘッダー(<header> 要素)の部分を取り出す
const headerOf = (html: string) => /<header[\s>][\s\S]*?<\/header>/.exec(html)?.[0] ?? "";

describe("画面の共通部品(アーキテクチャ設計書 3章、7.3)", () => {
  let t: TestApp;

  beforeEach(() => {
    t = createTestApp();
  });

  afterEach(() => {
    t.database.sqlite.close();
  });

  it("REQ-027-1 販売画面のヘッダーに、ログイン中のユーザーID、購入履歴へのリンク、ログアウトのボタンを表示する", async () => {
    for (const n of [1, 2]) {
      const { html, csrfToken } = await openSalesPage(t.app, (await login(t.app, `user${n}`, `demo-pass-${n}`)).cookie);
      const header = headerOf(html);

      expect(header).toContain(`ログイン中:user${n}`);
      expect(header).toContain('href="/history"');
      expect(header).toMatch(/<form method="post" action="\/logout">/);
      expect(header).toContain(`name="csrfToken" value="${csrfToken}"`);
      expect(header).toContain("ログアウト</button>");
    }
  });

  it("REQ-027-1 ログイン済みでのエラー画面にも共通のヘッダーを表示する", async () => {
    const { cookie } = await login(t.app);

    const res = await postForm(t.app, "/logout", { csrfToken: "" }, cookie);
    const header = headerOf(await res.text());

    expect(res.status).toBe(403);
    expect(header).toContain("ログイン中:user1");
    expect(header).toContain('href="/history"');
  });

  it("REQ-001 ログイン画面には、ログイン後の共通のヘッダーを表示しない", async () => {
    const { html } = await openLoginPage(t.app);

    expect(html).toContain("チケット発券システム");
    expect(headerOf(html)).toBe("");
  });

  it("各画面は共通のスタイルシート /static/app.css を読み込み、style 属性を使わない(CSP で style-src を 'self' に限るため)", async () => {
    const { cookie } = await login(t.app);
    const pages = [
      (await openLoginPage(t.app)).html,
      (await openSalesPage(t.app, cookie)).html,
      await (await postForm(t.app, "/logout", {}, cookie)).text(),
    ];

    for (const html of pages) {
      expect(html).toContain('<link rel="stylesheet" href="/static/app.css"');
      expect(html).not.toMatch(/\sstyle=/);
    }
  });

  it("各画面の HTML は <!DOCTYPE html> で始まる(ブラウザを標準モードで表示させる)", async () => {
    const { cookie } = await login(t.app);

    for (const html of [(await openLoginPage(t.app)).html, (await openSalesPage(t.app, cookie)).html]) {
      expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
    }
  });

  it("GET /static/app.css は、ログインなしで CSS を返し、デザインの値(キーカラー #0017C1 等)を用いる", async () => {
    const res = await get(t.app, "/static/app.css");
    const css = (await res.text()).toLowerCase();

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/^text\/css/);
    for (const value of ["#0017c1", "#1a1a1a", "#f2f2f2", "#ce0000", "#ffd43d"]) {
      expect(css).toContain(value);
    }
    expect(css).not.toMatch(/@import|url\(\s*["']?https?:/);
  });
});

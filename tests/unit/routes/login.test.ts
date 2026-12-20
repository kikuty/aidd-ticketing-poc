import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sessions } from "../../../src/db/schema.js";
import { createTestApp, openLoginPage, postForm, sessionCookie, type TestApp } from "../helpers/app.js";

// 画面の文言はアーキテクチャ設計書 7.2 から直接書き写す
const M01 = "ユーザーIDまたはパスワードが正しくありません。";
const M02 = "ユーザーIDとパスワードを入力してください。";
const M08 = "画面の有効期限が切れました。もう一度操作してください。";

describe("ログイン(アーキテクチャ設計書 4章 R2・R3、6章)", () => {
  let t: TestApp;

  beforeEach(() => {
    t = createTestApp();
  });

  afterEach(() => {
    t.database.sqlite.close();
  });

  // ログイン画面を開いてから送信する
  const submit = async (userId: string, password: string) => {
    const page = await openLoginPage(t.app);
    const res = await postForm(t.app, "/login", { userId, password, csrfToken: page.csrfToken }, page.cookie);
    return { res, html: await res.text() };
  };
  const loginUserIds = () => t.database.db.select().from(sessions).all().map((row) => row.userId);

  it("REQ-001 ログイン画面は、ユーザーID・パスワードの入力欄と CSRF トークンを持つフォームを表示する", async () => {
    const page = await openLoginPage(t.app);

    expect(page.res.status).toBe(200);
    expect(page.html).toContain('<form method="post" action="/login"');
    expect(page.html).toContain('<label for="userId">ユーザーID</label>');
    expect(page.html).toContain('<label for="password">パスワード</label>');
    expect(page.csrfToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(loginUserIds()).toEqual([null]);
  });

  it("TC-041 REQ-001-1 user2 / demo-pass-2、user3 / demo-pass-3 でログインすると、ログイン済みのセッションを発行して /sales へ移る", async () => {
    for (const [userId, password, id] of [["user2", "demo-pass-2", 2], ["user3", "demo-pass-3", 3]] as const) {
      const { res } = await submit(userId, password);

      expect(res.status).toBe(303);
      expect(res.headers.get("location")).toBe("/sales");
      expect(loginUserIds()).toContain(id);
    }
  });

  // いずれも 401 でログイン画面に M01 を表示し、セッションは匿名のまま(500 にならない)
  it.each([
    ["TC-042 REQ-001-2 他の購入者のパスワード", "user2", "demo-pass-1"],
    ["TC-044 REQ-002-1 大文字・小文字の違い", "user1", "Demo-pass-1"],
    ["TC-044 REQ-002-1 前の空白(除去しない)", "user1", " demo-pass-1"],
    ["TC-044 REQ-002-1 後の空白(除去しない)", "user1", "demo-pass-1 "],
    ["TC-045 REQ-002-2 存在しないユーザーID", "user9", "demo-pass-1"],
    ["TC-045 REQ-002-2 大文字・小文字の異なるユーザーID", "User1", "demo-pass-1"],
    ["TC-047 REQ-002 65文字のユーザーID", "u".repeat(65), "demo-pass-1"],
    ["TC-047 REQ-002 65文字のパスワード", "user1", "p".repeat(65)],
    ["TC-048 REQ-104-2 SQL を含むユーザーID(1)", "' OR '1'='1", "demo-pass-1"],
    ["TC-048 REQ-104-2 SQL を含むユーザーID(2)", "user1'--", "demo-pass-1"],
    ["TC-048 REQ-104-2 SQL を含むパスワード", "user1", "' OR '1'='1"],
  ])("%s では、401 でログイン画面に M01 を表示し、ログインしない", async (_label, userId, password) => {
    const { res, html } = await submit(userId, password);

    expect(res.status).toBe(401);
    expect(html).toContain(M01);
    expect(html).toContain('<form method="post" action="/login"');
    expect(loginUserIds()).toEqual([null]);
  });

  it.each([
    ["ユーザーIDが空", "", "demo-pass-1"],
    ["パスワードが空", "user1", ""],
    ["両方が空", "", ""],
  ])("TC-046 REQ-002-3 %s の場合は、401 で M02 を表示し、ログインしない", async (_label, userId, password) => {
    const { res, html } = await submit(userId, password);

    expect(res.status).toBe(401);
    expect(html).toContain(M02);
    expect(loginUserIds()).toEqual([null]);
  });

  it("TC-062 REQ-102-1 ログインの応答の Cookie に HttpOnly、SameSite=Lax、Secure、Path=/ を付け、有効期限は付けない", async () => {
    const { res } = await submit("user1", "demo-pass-1");
    const setCookie = res.headers.get("set-cookie") ?? "";

    expect(setCookie).toMatch(/^sid=[^;]+;/);
    for (const attribute of ["HttpOnly", "SameSite=Lax", "Secure", "Path=/"]) {
      expect(setCookie.split(/;\s*/)).toContain(attribute);
    }
    expect(setCookie).not.toMatch(/Max-Age|Expires/i);
  });

  it("TC-066 REQ-103-1 CSRF トークンがない・空・別のセッションのものの場合は、403 でログイン画面に M08 を表示し、ログインしない", async () => {
    const page = await openLoginPage(t.app);
    const other = await openLoginPage(t.app);
    const credentials = { userId: "user1", password: "demo-pass-1" };

    for (const [form, cookie] of [
      [credentials, page.cookie],
      [{ ...credentials, csrfToken: "" }, page.cookie],
      [{ ...credentials, csrfToken: other.csrfToken }, page.cookie],
      [{ ...credentials, csrfToken: page.csrfToken }, undefined],
    ] as const) {
      const res = await postForm(t.app, "/login", form, cookie);
      const html = await res.text();

      expect(res.status).toBe(403);
      expect(html).toContain(M08);
      // 新しい匿名のセッションでログイン画面を表示し、もう一度入力すればログインできるようにする
      expect(html).toMatch(/name="csrfToken" value="[A-Za-z0-9_-]{43}"/);
      expect(sessionCookie(res)).toBeDefined();
    }
    expect(loginUserIds().every((id) => id === null)).toBe(true);
  });
});

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sessions } from "../../../src/db/schema.js";
import { createTestApp, get, login, openLoginPage, openSalesPage, postForm, type TestApp } from "../helpers/app.js";

// 画面の文言はアーキテクチャ設計書 7.2 から直接書き写す
const M08 = "画面の有効期限が切れました。もう一度操作してください。";

// リダイレクトは、GET の後は 302、POST の後は 303 とする(アーキテクチャ設計書 4章)
const expectRedirect = (res: Response, status: 302 | 303, location: string) => {
  expect(res.status).toBe(status);
  expect(res.headers.get("location")).toBe(location);
};

describe("ログイン状態の確認・ログアウト・失効(アーキテクチャ設計書 4章 R1・R2・R4・R5、6章)", () => {
  let t: TestApp;

  beforeEach(() => {
    t = createTestApp();
  });

  afterEach(() => {
    t.database.sqlite.close();
  });

  it("TC-053 REQ-003 GET / は、未ログインでは /login へ、ログイン済みでは /sales へ移る", async () => {
    const { cookie } = await login(t.app);

    expectRedirect(await get(t.app, "/"), 302, "/login");
    expectRedirect(await get(t.app, "/", cookie), 302, "/sales");
  });

  it("TC-052 REQ-004-1 ログイン済み(user1〜user3)で GET /login すると /sales へ移る", async () => {
    for (const n of [1, 2, 3]) {
      const { cookie } = await login(t.app, `user${n}`, `demo-pass-${n}`);

      expectRedirect(await get(t.app, "/login", cookie), 302, "/sales");
    }
  });

  it("REQ-003-1 未ログイン(Cookie なし、匿名のセッション)で GET /sales すると /login へ移る", async () => {
    const anonymous = (await openLoginPage(t.app)).cookie;

    expectRedirect(await get(t.app, "/sales"), 302, "/login");
    expectRedirect(await get(t.app, "/sales", anonymous), 302, "/login");
  });

  it("TC-063 REQ-102-2 ログインでセッションを再発行し、ログイン前の Cookie では /login へ移る", async () => {
    const { cookie, before } = await login(t.app);

    expect(cookie).not.toBe("");
    expect(cookie).not.toBe(before);
    expect((await get(t.app, "/sales", cookie)).status).toBe(200);
    expectRedirect(await get(t.app, "/sales", before), 302, "/login");
  });

  it("TC-064 REQ-102 署名を改変した Cookie、存在しないセッションの Cookie で GET /sales すると /login へ移る", async () => {
    const { cookie } = await login(t.app);
    const [id = "", signature = ""] = cookie.split(".");
    const tampered = `${id}.${signature.slice(0, -1)}${signature.endsWith("A") ? "B" : "A"}`;
    expect((await get(t.app, "/sales", cookie)).status).toBe(200);

    expectRedirect(await get(t.app, "/sales", tampered), 302, "/login");
    t.database.db.delete(sessions).run();
    expectRedirect(await get(t.app, "/sales", cookie), 302, "/login");
  });

  it("TC-056 REQ-005 ログアウトでセッションを削除して /login へ移り、ログアウト前の Cookie では /login へ移る", async () => {
    const { cookie } = await login(t.app);
    const { csrfToken } = await openSalesPage(t.app, cookie);

    expectRedirect(await postForm(t.app, "/logout", { csrfToken }, cookie), 303, "/login");
    expect(t.database.db.select().from(sessions).all().filter((row) => row.userId !== null)).toHaveLength(0);
    expectRedirect(await get(t.app, "/sales", cookie), 302, "/login");
  });

  it("TC-051 REQ-003-2 未ログインで POST /logout すると /login へ移る", async () => {
    expectRedirect(await postForm(t.app, "/logout", { csrfToken: "x" }), 303, "/login");
  });

  it("TC-067 REQ-103-1 CSRF トークンがない・空・別のセッションのものの POST /logout は、403 でエラー画面を表示し、ログアウトしない", async () => {
    const { cookie } = await login(t.app);
    const other = await openSalesPage(t.app, (await login(t.app, "user2", "demo-pass-2")).cookie);

    for (const form of [{}, { csrfToken: "" }, { csrfToken: other.csrfToken }]) {
      const res = await postForm(t.app, "/logout", form, cookie);
      const html = await res.text();

      expect(res.status).toBe(403);
      expect(html).toContain(M08);
      expect(html).toContain('href="/sales"');
      expect((await get(t.app, "/sales", cookie)).status).toBe(200);
    }
  });

  it("TC-059 REQ-006-1 最後のリクエストから 300,000 ミリ秒ちょうどは有効、300,001 ミリ秒では /login へ移る", async () => {
    const first = await login(t.app);
    const second = await login(t.app, "user2", "demo-pass-2");

    t.clock.now += 300_000;
    expect((await get(t.app, "/sales", first.cookie)).status).toBe(200);
    t.clock.now += 1;
    expectRedirect(await get(t.app, "/sales", second.cookie), 302, "/login");
  });

  it("TC-061 REQ-006-2 4分ごとに3回(計12分)リクエストしても失効しない", async () => {
    const { cookie } = await login(t.app);

    for (let i = 0; i < 3; i++) {
      t.clock.now += 240_000;
      expect((await get(t.app, "/sales", cookie)).status).toBe(200);
    }
  });
});

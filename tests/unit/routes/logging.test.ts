import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../../src/app.js";
import { openDatabase, type Database } from "../../../src/db/client.js";
import { initializeDatabase } from "../../../src/db/init.js";
import { TEST_ITERATIONS, TEST_SECRET, get, login, openLoginPage, openSalesPage, postForm, type TestApp } from "../helpers/app.js";

// 画面の文言はアーキテクチャ設計書 7.2 から直接書き写す
const M11 = "エラーが発生しました。時間をおいて、もう一度お試しください。";

// エラー処理とログ(アーキテクチャ設計書 7.4)。ログの出力先を差し替えて、出力された行を調べる
describe("エラー処理とログ(アーキテクチャ設計書 7.4)", () => {
  let database: Database;
  let app: TestApp["app"];
  let lines: string[];
  const clock = { now: 1_797_000_000_000 };

  beforeEach(() => {
    database = openDatabase(":memory:");
    initializeDatabase(database.db, { iterations: TEST_ITERATIONS });
    lines = [];
    app = createApp({ db: database.db, secret: TEST_SECRET, now: () => clock.now, iterations: TEST_ITERATIONS, writeLog: (line) => lines.push(line) });
  });

  afterEach(() => {
    if (database.sqlite.open) database.sqlite.close();
  });

  const entries = () => lines.map((line) => JSON.parse(line) as Record<string, unknown>);

  it("REQ-110 リクエストごとに、日時・レベル・メソッド・パス・ステータスを1行の JSON で出力する", async () => {
    await openLoginPage(app);

    expect(lines).toHaveLength(1);
    expect(lines[0]).not.toContain("\n");
    expect(entries()[0]).toEqual({ time: "2026-12-11T14:40:00.000Z", level: "info", method: "GET", path: "/login", status: 200 });
  });

  it("TC-142 REQ-105-1 販売画面の表示で DB の例外(接続エラーを模擬)が起きると、500 で M11。HTML にスタックトレース・SQL・例外のメッセージがない", async () => {
    const { cookie } = await login(app);
    database.sqlite.close();

    const res = await get(app, "/sales", cookie);

    expect(res.status).toBe(500);
    const html = await res.text();
    expect(html).toContain(M11);
    for (const leak of ["database connection is not open", "TypeError", "    at ", "select ", "sessions"]) {
      expect(html).not.toContain(leak);
    }
  });

  it("TC-147 REQ-110-1 内部エラーは1行の JSON で、エラーの種類とスタックトレースを記録し、例外のメッセージ(SQL、値)は記録しない", async () => {
    database.sqlite.exec("CREATE TRIGGER fail_purchase BEFORE INSERT ON purchases BEGIN SELECT RAISE(ABORT, 'injected failure'); END;");
    const { cookie } = await login(app);
    const { csrfToken } = await openSalesPage(app, cookie);
    const confirm = await postForm(app, "/purchase/confirm", { selection: "1-2", quantity: "2", csrfToken }, cookie);
    const purchaseToken = (confirm.headers.get("location") ?? "").split("/").at(-1) ?? "";
    lines.length = 0;

    await postForm(app, "/purchase/commit", { purchaseToken, csrfToken }, cookie);

    expect(lines).toHaveLength(1);
    const entry = entries()[0] ?? {};
    expect(entry).toMatchObject({ level: "error", method: "POST", path: "/purchase/commit", status: 500 });
    expect(typeof entry.errorType).toBe("string");
    expect(Array.isArray(entry.stack)).toBe(true);
    expect((entry.stack as unknown[]).length).toBeGreaterThan(0);
    for (const leak of ["injected failure", "insert into", "params", purchaseToken, csrfToken]) {
      expect(lines[0]).not.toContain(leak);
    }
  });

  it("TC-147 REQ-110-1 ログインの成功・失敗、購入の確定のログに、パスワード・セッション ID・CSRF トークン・Cookie の値を含めない", async () => {
    const failed = await openLoginPage(app);
    await postForm(app, "/login", { userId: "user1", password: "wrong-pass-1", csrfToken: failed.csrfToken }, failed.cookie);
    const { cookie, before } = await login(app);
    const { csrfToken } = await openSalesPage(app, cookie);
    const confirm = await postForm(app, "/purchase/confirm", { selection: "1-2", quantity: "2", csrfToken }, cookie);
    const purchaseToken = (confirm.headers.get("location") ?? "").split("/").at(-1) ?? "";
    await postForm(app, "/purchase/commit", { purchaseToken, csrfToken }, cookie);

    expect(entries().map((e) => `${String(e.method)} ${String(e.path)} ${String(e.status)}`)).toContain("POST /purchase/commit 303");
    const output = lines.join("\n");
    for (const secret of ["demo-pass-1", "wrong-pass-1", cookie, before, failed.cookie, failed.csrfToken, csrfToken, ...cookie.split("."), "sid="]) {
      expect(output).not.toContain(secret);
    }
  });
});

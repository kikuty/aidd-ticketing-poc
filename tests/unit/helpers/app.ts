// ルートの API テストの共通部品。インメモリの DB に初期データを登録し、アプリケーションを組み立てる
import { createApp } from "../../../src/app.js";
import { openDatabase } from "../../../src/db/client.js";
import { initializeDatabase } from "../../../src/db/init.js";

export const TEST_SECRET = Buffer.alloc(32, "k");
export const TEST_ITERATIONS = 1000;

export type TestApp = ReturnType<typeof createTestApp>;

export function createTestApp() {
  const database = openDatabase(":memory:");
  initializeDatabase(database.db, { iterations: TEST_ITERATIONS });
  const clock = { now: 1_797_000_000_000 };
  const app = createApp({ db: database.db, secret: TEST_SECRET, now: () => clock.now, iterations: TEST_ITERATIONS, writeLog: () => undefined });
  return { database, app, clock };
}

// 応答の Set-Cookie からセッションの Cookie の値を取り出す
export function sessionCookie(res: Response): string | undefined {
  return /(?:^|,\s*)sid=([^;]+)/.exec(res.headers.get("set-cookie") ?? "")?.[1];
}

export function get(app: TestApp["app"], path: string, cookie?: string) {
  return app.request(path, { headers: cookie ? { cookie: `sid=${cookie}` } : {} });
}

// フォームの送信。ブラウザと同じく、自身のオリジン(テストでは http://localhost)を Origin ヘッダーに付ける(6章 CSRF)。
// headers で Origin 等を差し替えられる
export function postForm(
  app: TestApp["app"],
  path: string,
  form: Record<string, string>,
  cookie?: string,
  headers: Record<string, string> = { origin: "http://localhost" },
) {
  return app.request(path, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", ...headers, ...(cookie ? { cookie: `sid=${cookie}` } : {}) },
    body: new URLSearchParams(form).toString(),
  });
}

// ログイン画面を開き、匿名のセッションの Cookie と、フォームに埋め込まれた CSRF トークンを得る
export async function openLoginPage(app: TestApp["app"], cookie?: string) {
  const res = await get(app, "/login", cookie);
  const html = await res.text();
  const csrfToken = /name="csrfToken" value="([^"]+)"/.exec(html)?.[1] ?? "";
  return { res, html, cookie: sessionCookie(res) ?? cookie ?? "", csrfToken };
}

// ログインし、ログイン後のセッションの Cookie と、ログイン前の匿名のセッションの Cookie を返す
export async function login(app: TestApp["app"], userId = "user1", password = "demo-pass-1") {
  const page = await openLoginPage(app);
  const res = await postForm(app, "/login", { userId, password, csrfToken: page.csrfToken }, page.cookie);
  return { res, cookie: sessionCookie(res) ?? "", before: page.cookie };
}

// ログイン後の画面(販売画面)を開き、フォームに埋め込まれた CSRF トークンを得る
export async function openSalesPage(app: TestApp["app"], cookie: string) {
  const res = await get(app, "/sales", cookie);
  const html = await res.text();
  return { res, html, csrfToken: /name="csrfToken" value="([^"]+)"/.exec(html)?.[1] ?? "" };
}

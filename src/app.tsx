import { Hono, type Context } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { createAuthenticator } from "./auth/login.js";
import { createSessionStore, isValidCsrfToken } from "./auth/session.js";
import type { Database } from "./db/client.js";
import { MESSAGES } from "./domain/messages.js";
import { ErrorPage } from "./views/error.js";
import { LoginPage } from "./views/login.js";
import { SalesPage } from "./views/sales.js";

export const APP_TITLE = "チケット発券システム";

// アプリケーションが外部から受け取る依存関係(アーキテクチャ設計書 2.2)
export interface AppDeps {
  db: Database["db"];
  secret: Buffer;
  // 現在時刻(UNIX 時間のミリ秒)。テストでは失効の判定のために差し替える
  now: () => number;
  // パスワードハッシュの反復回数。テストでのみ小さくする(アーキテクチャ設計書 9章)
  iterations?: number;
}

const SESSION_COOKIE = "sid";

// セッションの Cookie。HttpOnly、SameSite=Lax、Secure、Path=/ とし、有効期限は付けない(REQ-102)
function setSessionCookie(c: Context, value: string) {
  setCookie(c, SESSION_COOKIE, value, { httpOnly: true, secure: true, sameSite: "Lax", path: "/" });
}

const formText = (value: unknown) => (typeof value === "string" ? value : "");

export function createApp({ db, secret, now, iterations }: AppDeps): Hono {
  const app = new Hono();
  const sessions = createSessionStore({ db, secret, now });
  const authenticate = createAuthenticator(db, iterations);

  // Issue 1 のひな形。R1(ログイン状態に応じたリダイレクト)は Issue 5 で実装する。
  // 画面に共通の骨格(レイアウト)は、画面を追加する Issue 4 で部品に分ける
  app.get("/", (c) =>
    c.html(
      <html lang="ja">
        <head>
          <meta charset="utf-8" />
          <title>{APP_TITLE}</title>
        </head>
        <body>
          <h1>{APP_TITLE}</h1>
        </body>
      </html>,
    ),
  );

  // R2:ログイン画面。有効なセッションがなければ匿名のセッションを発行し、CSRF トークンを埋め込む
  app.get("/login", (c) => {
    let session = sessions.load(getCookie(c, SESSION_COOKIE));
    if (!session) {
      const issued = sessions.start();
      setSessionCookie(c, issued.cookie);
      session = issued.session;
    }
    return c.html(<LoginPage csrfToken={session.csrfToken} />);
  });

  // R3:ログイン。CSRF トークンを確かめてから認証し、成功時はセッションを再発行する
  app.post("/login", async (c) => {
    const form = await c.req.parseBody();
    const session = sessions.load(getCookie(c, SESSION_COOKIE));
    if (!session || !isValidCsrfToken(session, formText(form.csrfToken))) {
      // 新しい匿名のセッションでログイン画面を表示し、もう一度入力すればログインできるようにする
      if (session) sessions.destroy(session);
      const issued = sessions.start();
      setSessionCookie(c, issued.cookie);
      return c.html(<LoginPage csrfToken={issued.session.csrfToken} message={MESSAGES.M08} />, 403);
    }
    const result = authenticate(formText(form.userId), formText(form.password));
    if (!result.ok) {
      return c.html(<LoginPage csrfToken={session.csrfToken} message={MESSAGES[result.message]} />, 401);
    }
    setSessionCookie(c, sessions.regenerate(session, result.userId).cookie);
    return c.redirect("/sales", 303);
  });

  // 仮の実装:正しいパスで、誤った応答(501)を返す。R4 ログアウト、R5 販売画面(仮の画面)
  app.post("/logout", (c) => c.html(<ErrorPage message="" loggedIn={false} />, 501));
  app.get("/sales", (c) => c.html(<SalesPage userId="" csrfToken="" />, 501));

  return app;
}

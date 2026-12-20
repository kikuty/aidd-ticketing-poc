import { Hono, type Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { eq } from "drizzle-orm";
import { createAuthenticator } from "./auth/login.js";
import { createSessionStore, isValidCsrfToken, type Session } from "./auth/session.js";
import type { Database } from "./db/client.js";
import { users } from "./db/schema.js";
import { MESSAGES } from "./domain/messages.js";
import { securityHeaders } from "./http/security.js";
import { ErrorPage } from "./views/error.js";
import { LoginPage } from "./views/login.js";
import { SalesPage } from "./views/sales.js";
import { APP_CSS } from "./views/styles.js";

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

// 認証の確認を通ったリクエストで、ルートが参照するログイン中のセッションとユーザーID
type Env = { Variables: { session: Session; loginId: string } };

// セッションの Cookie。HttpOnly、SameSite=Lax、Secure、Path=/ とし、有効期限は付けない(REQ-102)
function setSessionCookie(c: Context, value: string) {
  setCookie(c, SESSION_COOKIE, value, { httpOnly: true, secure: true, sameSite: "Lax", path: "/" });
}

const formText = (value: unknown) => (typeof value === "string" ? value : "");

export function createApp({ db, secret, now, iterations }: AppDeps): Hono<Env> {
  const app = new Hono<Env>();
  const sessions = createSessionStore({ db, secret, now });
  const authenticate = createAuthenticator(db, iterations);
  const findUser = (id: number) => db.select({ loginId: users.loginId }).from(users).where(eq(users.id, id)).get();

  // 認証が必要なルートの前に置く。未ログイン(セッションの失効を含む)はログイン画面へ移る(REQ-003、006)。
  // リダイレクトは、GET の後は 302、POST の後は 303 とする(アーキテクチャ設計書 4章)
  const requireLogin = createMiddleware<Env>(async (c, next) => {
    const session = sessions.load(getCookie(c, SESSION_COOKIE));
    const user = session?.userId == null ? undefined : findUser(session.userId);
    if (!session || !user) return c.redirect("/login", c.req.method === "GET" ? 302 : 303);
    c.set("session", session);
    c.set("loginId", user.loginId);
    await next();
  });

  // 仮の実装:応答ヘッダーの共通の処理(何もしない)
  app.use("*", securityHeaders);

  // 共通のスタイルシート。ログイン前の画面でも使うため、認証を要しない
  app.get("/static/app.css", (c) => c.body(APP_CSS, 200, { "content-type": "text/css; charset=utf-8" }));

  // R1:ログイン状態に応じて、販売画面又はログイン画面へ移る
  app.get("/", (c) => c.redirect(sessions.load(getCookie(c, SESSION_COOKIE))?.userId == null ? "/login" : "/sales", 302));

  // R2:ログイン画面。有効なセッションがなければ匿名のセッションを発行し、CSRF トークンを埋め込む
  app.get("/login", (c) => {
    let session = sessions.load(getCookie(c, SESSION_COOKIE));
    if (session?.userId != null) return c.redirect("/sales", 302);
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

  // R4:ログアウト。CSRF トークンを確かめてからセッションを削除する(REQ-005、103)
  app.post("/logout", requireLogin, async (c) => {
    const form = await c.req.parseBody();
    const session = c.get("session");
    if (!isValidCsrfToken(session, formText(form.csrfToken))) {
      return c.html(<ErrorPage message={MESSAGES.M08} user={{ loginId: c.get("loginId"), csrfToken: session.csrfToken }} />, 403);
    }
    sessions.destroy(session);
    deleteCookie(c, SESSION_COOKIE, { secure: true, path: "/" });
    return c.redirect("/login", 303);
  });

  // R5:販売画面(仮の画面)。公演・券種の選択は Issue 5 以降で実装する
  app.get("/sales", requireLogin, (c) =>
    c.html(<SalesPage user={{ loginId: c.get("loginId"), csrfToken: c.get("session").csrfToken }} />),
  );

  return app;
}

import { Hono, type Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { bodyLimit } from "hono/body-limit";
import { csrf } from "hono/csrf";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import { eq } from "drizzle-orm";
import { createAuthenticator } from "./auth/login.js";
import { createSessionStore, isValidCsrfToken, type Session } from "./auth/session.js";
import type { Database } from "./db/client.js";
import { users } from "./db/schema.js";
import { MESSAGES, messageText } from "./domain/messages.js";
import { requestLog, writeStdout } from "./http/log.js";
import { BODY_LIMIT_BYTES, securityHeaders } from "./http/security.js";
import { cancelPendingPurchase, commitPurchase, createPendingPurchase, findPendingPurchase, listShows } from "./services/sales.js";
import { listPurchaseHistory } from "./services/history.js";
import { CompletePage } from "./views/complete.js";
import { ConfirmPage } from "./views/confirm.js";
import { ErrorPage } from "./views/error.js";
import { HistoryPage } from "./views/history.js";
import type { LoginUser } from "./views/layout.js";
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
  // ログの1行(JSON)の出力先。既定は標準出力。テストでは差し替えて出力を調べる(7.4)
  writeLog?: (line: string) => void;
  // Strict-Transport-Security を付けるか。公開環境でのみ有効にする(2.3)
  hsts?: boolean;
}

const SESSION_COOKIE = "sid";

// 認証の確認を通ったリクエストで、ルートが参照するログイン中のセッションとユーザーID
type Env = { Variables: { session: Session; userId: number; loginId: string } };

// 未ログインで通すルート(メソッドとパス)。これ以外は認証を要する(4章 R1〜R3、共通のスタイルシート)
const PUBLIC_ROUTES = new Set(["GET /", "GET /login", "POST /login", "GET /static/app.css"]);
// 状態を変えないメソッド。これ以外は CSRF トークンを確かめる
const SAFE_METHODS = new Set(["GET", "OPTIONS"]);

// セッションの Cookie。HttpOnly、SameSite=Lax、Secure、Path=/ とし、有効期限は付けない(REQ-102)
function setSessionCookie(c: Context<Env>, value: string) {
  setCookie(c, SESSION_COOKIE, value, { httpOnly: true, secure: true, sameSite: "Lax", path: "/" });
}

const formText = (value: unknown) => (typeof value === "string" ? value : "");

export function createApp({ db, secret, now, iterations, writeLog = writeStdout, hsts = false }: AppDeps): Hono<Env> {
  const app = new Hono<Env>();
  const sessions = createSessionStore({ db, secret, now });
  const authenticate = createAuthenticator(db, iterations);
  const findUser = (id: number) => db.select({ id: users.id, loginId: users.loginId }).from(users).where(eq(users.id, id)).get();

  // ログインの CSRF トークンの照合に失敗した場合は、新しい匿名のセッションでログイン画面に M08 を表示し、
  // もう一度入力すればログインできるようにする(6章)。Origin の確認の失敗は onError でエラー画面を表示する
  // ログイン中に、ログイン前に開いた古いフォームを送信した場合は、ログイン中のセッションを残して販売画面へ移す(#54 A1)
  const loginExpired = (c: Context<Env>) => {
    const old = sessions.load(getCookie(c, SESSION_COOKIE));
    if (old?.userId != null) return c.redirect("/sales", 303);
    if (old) sessions.destroy(old);
    const issued = sessions.start();
    setSessionCookie(c, issued.cookie);
    return c.html(<LoginPage csrfToken={issued.session.csrfToken} message={MESSAGES.M08} />, 403);
  };
  const userOf = (c: Context<Env>): LoginUser => ({ loginId: c.get("loginId"), csrfToken: c.get("session").csrfToken });
  // 認証の確認の前に拒否した場合(Origin の確認、本文の上限)に、Cookie からログイン中の利用者を求める。共通のヘッダーの表示に使う
  const cookieUser = (c: Context<Env>): LoginUser | undefined => {
    const session = sessions.load(getCookie(c, SESSION_COOKIE));
    const user = session?.userId == null ? undefined : findUser(session.userId);
    return session && user ? { loginId: user.loginId, csrfToken: session.csrfToken } : undefined;
  };

  // 共通の処理は、ログ → 応答ヘッダー → 本文の上限 → Origin の確認 → 認証の確認 → CSRF トークンの確認の順に行う
  app.use("*", requestLog(writeLog, now));
  app.use("*", securityHeaders({ hsts }));
  // 本文の上限を超える送信は、413 で M11 のエラー画面を表示する(#54 A3、7.3)
  app.use("*", bodyLimit({ maxSize: BODY_LIMIT_BYTES, onError: (c) => c.html(<ErrorPage message={MESSAGES.M11} user={cookieUser(c as Context<Env>)} />, 413) }));
  // Origin 又は Sec-Fetch-Site が自身のオリジンでないフォームの送信を拒否する(6章 CSRF、REQ-103)
  app.use("*", csrf());

  // 認証の確認は原則拒否とし、未ログインで通すのは PUBLIC_ROUTES だけとする。それ以外は、ルートの有無にかかわらず
  // ログイン画面へ移す(REQ-003、006、R12)。リダイレクトは、GET の後は 302、POST の後は 303 とする(4章)。
  // ログイン後の GET 以外のリクエストは、ルートの処理の前に CSRF トークンを確かめる(REQ-103)
  const requireLogin = createMiddleware<Env>(async (c, next) => {
    const method = c.req.method === "HEAD" ? "GET" : c.req.method;
    if (PUBLIC_ROUTES.has(`${method} ${c.req.path}`)) return next();
    const session = sessions.load(getCookie(c, SESSION_COOKIE));
    const user = session?.userId == null ? undefined : findUser(session.userId);
    if (!session || !user) return c.redirect("/login", method === "GET" ? 302 : 303);
    c.set("session", session);
    c.set("userId", user.id);
    c.set("loginId", user.loginId);
    if (!SAFE_METHODS.has(method) && !isValidCsrfToken(session, formText((await c.req.parseBody()).csrfToken))) {
      return c.html(<ErrorPage message={MESSAGES.M08} user={userOf(c)} />, 403);
    }
    await next();
  });
  app.use("*", requireLogin);

  // Origin の確認と本文の上限による拒否。Origin の確認による 403 はエラー画面で示す。
  // 想定外の例外は、500 で M11 のエラー画面を表示し、例外の内容は画面に出さない(REQ-105)。ログは requestLog で出力する
  app.onError((error, c) => {
    if (error instanceof HTTPException && error.status === 403) {
      // 他サイトからの送信の応答では Cookie を発行しない。発行すると、ログイン中の Cookie を上書きしてログアウトさせるため(#54 A1)。
      // ログイン中であれば、共通のヘッダーを表示する(#54 A4、REQ-027)
      return c.html(<ErrorPage message={MESSAGES.M08} user={cookieUser(c)} />, 403);
    }
    if (error instanceof HTTPException) return error.getResponse();
    // 認証の確認を通った後の例外では、ログイン中の画面(共通のヘッダー、販売画面へのリンク)で示す
    const user = c.get("loginId") === undefined ? undefined : userOf(c);
    return c.html(<ErrorPage message={MESSAGES.M11} user={user} />, 500);
  });

  // ログイン済みで存在しないパス(未ログインの場合は、上記の認証の確認でログイン画面へ移る)
  app.notFound((c) => c.html(<ErrorPage message={MESSAGES.M12} user={userOf(c)} />, 404));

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
    if (!session || !isValidCsrfToken(session, formText(form.csrfToken))) return loginExpired(c);
    const result = authenticate(formText(form.userId), formText(form.password));
    if (!result.ok) {
      return c.html(<LoginPage csrfToken={session.csrfToken} message={MESSAGES[result.message]} />, 401);
    }
    setSessionCookie(c, sessions.regenerate(session, result.userId).cookie);
    return c.redirect("/sales", 303);
  });

  // R4:ログアウト。CSRF トークンは共通の処理で確かめ済み(REQ-005、103)
  app.post("/logout", (c) => {
    sessions.destroy(c.get("session"));
    deleteCookie(c, SESSION_COOKIE, { secure: true, path: "/" });
    return c.redirect("/login", 303);
  });

  // R5:販売画面。公演ごとの券種・料金・残席と、選択のフォームを表示する。保存したメッセージは1回だけ表示し、
  // 完了の記録を消去する(以後、完了画面は表示しない)
  // HEAD は本文を返さないため、メッセージと完了の記録を消さない(#54 A7)
  app.get("/sales", (c) => {
    const session = c.get("session");
    const consume = c.req.method !== "HEAD";
    if (consume) sessions.clearCompleted(session);
    const flash = consume ? sessions.takeFlash(session) : null;
    const message = flash ? messageText(flash.id, flash.value) : undefined;
    return c.html(<SalesPage user={userOf(c)} shows={listShows(db)} message={message} />);
  });

  // R6:選択。購入できる場合は選択を購入トークンとともに保存して確認画面へ、できない場合はメッセージを保存して販売画面へ移る
  app.post("/purchase/confirm", async (c) => {
    const form = await c.req.parseBody();
    const session = c.get("session");
    const result = createPendingPurchase(db, {
      sessionIdHash: session.idHash,
      userId: c.get("userId"),
      selection: formText(form.selection),
      quantity: formText(form.quantity),
      now: now(),
    });
    if (!result.ok) {
      sessions.setFlash(session, result.flash.id, result.flash.value);
      return c.redirect("/sales", 303);
    }
    return c.redirect(`/purchase/confirm/${result.purchaseToken}`, 303);
  });

  // R7:確認画面。当該セッションの選択として保存された購入トークンでない場合は販売画面へ移る(REQ-026)
  app.get("/purchase/confirm/:token", (c) => {
    const pending = findPendingPurchase(db, c.get("session").idHash, c.req.param("token"));
    if (!pending) return c.redirect("/sales", 302);
    return c.html(<ConfirmPage user={userOf(c)} purchase={pending} />);
  });

  // R8:戻る。当該セッションの選択を破棄して販売画面へ移る(REQ-012)
  app.post("/purchase/cancel", async (c) => {
    const form = await c.req.parseBody();
    cancelPendingPurchase(db, c.get("session").idHash, formText(form.purchaseToken));
    return c.redirect("/sales", 303);
  });

  // R9:購入の確定(5章)。確定した場合と確定済みの場合は完了画面へ、購入トークンが無効な場合は M09 を保存して販売画面へ移る
  app.post("/purchase/commit", async (c) => {
    const form = await c.req.parseBody();
    const session = c.get("session");
    const result = commitPurchase(db, {
      sessionIdHash: session.idHash,
      userId: c.get("userId"),
      purchaseToken: formText(form.purchaseToken),
      now: now(),
    });
    if (!result.ok) {
      // 確定できなかった理由(M05・M06)を表示する前の再送では、M09 で上書きしない(#54 A2、REQ-014、016)
      if (result.flash.id !== "M09" || !sessions.hasFlash(session)) sessions.setFlash(session, result.flash.id, result.flash.value);
      return c.redirect("/sales", 303);
    }
    return c.redirect("/purchase/complete", 303);
  });

  // R10:完了画面。当該セッションに完了の記録がない場合は販売画面へ移る(REQ-026)
  app.get("/purchase/complete", (c) => {
    if (!sessions.hasCompleted(c.get("session"))) return c.redirect("/sales", 302);
    return c.html(<CompletePage user={userOf(c)} />);
  });

  // R11:購入履歴画面。ログイン中の購入者の購入だけを表示する(REQ-019、020)
  app.get("/history", (c) => c.html(<HistoryPage user={userOf(c)} rows={listPurchaseHistory(db, c.get("userId"))} />));

  return app;
}

// ログイン画面(アーキテクチャ設計書 3章)。画面の共通部品と見た目は、Issue 4 の後続の PR で画面案に合わせる
import { APP_NAME } from "./constants.js";

export function LoginPage({ csrfToken, message }: { csrfToken: string; message?: string | undefined }) {
  return (
    <html lang="ja">
      <head>
        <meta charset="utf-8" />
        <title>ログイン - {APP_NAME}</title>
      </head>
      <body>
        <main>
          <h1>ログイン</h1>
          {message ? <p role="alert">{message}</p> : null}
          <form method="post" action="/login">
            <input type="hidden" name="csrfToken" value={csrfToken} />
            <label for="userId">ユーザーID</label>
            <input id="userId" name="userId" type="text" autocomplete="username" />
            <label for="password">パスワード</label>
            <input id="password" name="password" type="password" autocomplete="current-password" />
            <button type="submit">ログイン</button>
          </form>
        </main>
      </body>
    </html>
  );
}

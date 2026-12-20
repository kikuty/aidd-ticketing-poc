// ログイン画面(アーキテクチャ設計書 3章)。確定済みの画面案に従う
import { Brand, Document } from "./layout.js";

export function LoginPage({ csrfToken, message }: { csrfToken: string; message?: string | undefined }) {
  return (
    <Document title="ログイン">
      <div class="login">
        <Brand />
        <main class="card">
          <h1>ログイン</h1>
          {message ? (
            <p role="alert" class="alert">
              <strong>エラー:</strong>
              {message}
            </p>
          ) : null}
          <form method="post" action="/login" class="form">
            <input type="hidden" name="csrfToken" value={csrfToken} />
            <div class="field">
              <label for="userId">ユーザーID</label>
              <input id="userId" name="userId" type="text" autocomplete="username" />
            </div>
            <div class="field">
              <label for="password">パスワード</label>
              <input id="password" name="password" type="password" autocomplete="current-password" />
            </div>
            <button type="submit" class="button">ログイン</button>
          </form>
        </main>
      </div>
    </Document>
  );
}

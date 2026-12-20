// 画面の共通部品(アーキテクチャ設計書 3章)。見た目は確定済みの画面案に従い、共通のスタイルシートで指定する
import { raw } from "hono/html";
import type { Child } from "hono/jsx";

export interface LoginUser {
  loginId: string;
  csrfToken: string;
}

const APP_NAME = "チケット発券システム";

// アプリケーション名とアイコン(チケットの形)
export function Brand() {
  return (
    <div class="brand">
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#0017c1" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z" />
        <path d="M14 6v12" stroke-dasharray="2 2" />
      </svg>
      <span>{APP_NAME}</span>
    </div>
  );
}

// HTML の骨格。文書型を宣言し、ブラウザを標準モードで表示させる。
// 各画面は共通のスタイルシートだけを読み込む(style 属性・外部のフォントは使わない。7.3 の CSP による)
export function Document({ title, children }: { title: string; children?: Child }) {
  return (
    <>
      {raw("<!DOCTYPE html>")}
      <html lang="ja">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>{`${title} - ${APP_NAME}`}</title>
          <link rel="stylesheet" href="/static/app.css" />
        </head>
        <body>{children}</body>
      </html>
    </>
  );
}

// ログイン後の画面。共通のヘッダーに、ユーザーID、購入履歴へのリンク、ログアウトのボタンを置く(REQ-005、027)
export function AppLayout({ title, user, current, children }: { title: string; user: LoginUser; current?: "history"; children?: Child }) {
  return (
    <Document title={title}>
      <header>
        <div class="header-inner">
          <Brand />
          <nav class="header-nav" aria-label="ユーザーメニュー">
            <span class="user">ログイン中:{user.loginId}</span>
            <a href="/history" aria-current={current === "history" ? "page" : undefined}>
              購入履歴
            </a>
            <form method="post" action="/logout">
              <input type="hidden" name="csrfToken" value={user.csrfToken} />
              <button type="submit" class="button-outline">ログアウト</button>
            </form>
          </nav>
        </div>
      </header>
      <main class="content">{children}</main>
    </Document>
  );
}

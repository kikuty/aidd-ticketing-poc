import { Hono } from "hono";

export const APP_TITLE = "チケット発券システム";

// アプリケーションを組み立てる。DB 等の依存関係は、後続の Issue で引数として受け取る
export function createApp(): Hono {
  const app = new Hono();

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

  return app;
}

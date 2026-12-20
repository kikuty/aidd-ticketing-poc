import { Hono } from "hono";
import type { Database } from "./db/client.js";

export const APP_TITLE = "チケット発券システム";

// アプリケーションが外部から受け取る依存関係
export interface AppDeps {
  db: Database["db"];
  secret: Buffer;
  now: () => number;
  iterations?: number;
}

// 仮の実装:ログインのルートは署名だけを持ち、誤った値を返す
export function createApp(_deps: AppDeps): Hono {
  const app = new Hono();
  app.get("/login", (c) => c.html(""));
  app.post("/login", (c) => c.html(""));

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

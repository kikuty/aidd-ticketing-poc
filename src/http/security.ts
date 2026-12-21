// セキュリティに関する共通の処理(アーキテクチャ設計書 6章、7.3)
import { createMiddleware } from "hono/factory";

// リクエストの本文の上限。本システムのフォームは数百バイトのため、16KB とする
export const BODY_LIMIT_BYTES = 16 * 1024;

// 外部のスクリプト・スタイル・フレームへの埋込みを許さない(REQ-104)。スタイルは /static/app.css だけを読み込む
const CONTENT_SECURITY_POLICY = "default-src 'none'; style-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";

// すべての応答に付けるヘッダー(7.3)。Cache-Control は、ログアウト後に戻る操作で画面を表示させないため、
// HTML に限らずすべての応答に no-store を付ける(REQ-025)。Strict-Transport-Security は、localhost に付けると
// 他の開発用のサーバに影響するため、公開環境の設定(hsts)でのみ付ける(2.3)
export const securityHeaders = ({ hsts }: { hsts: boolean }) =>
  createMiddleware(async (c, next) => {
    await next();
    if (hsts) c.header("Strict-Transport-Security", "max-age=31536000");
    c.header("Cache-Control", "no-store");
    c.header("Content-Security-Policy", CONTENT_SECURITY_POLICY);
    c.header("X-Content-Type-Options", "nosniff");
    c.header("Referrer-Policy", "no-referrer");
  });

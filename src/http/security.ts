// セキュリティに関する共通の処理(アーキテクチャ設計書 6章、7.3)。仮の実装:正しい署名で、何もしない
import { createMiddleware } from "hono/factory";

export const BODY_LIMIT_BYTES = 0;

export const securityHeaders = createMiddleware(async (_c, next) => {
  await next();
});

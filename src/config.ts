// 環境変数からの設定の読込み。秘密の値(SESSION_SECRET)はリポジトリに含めず、環境変数からだけ読み込む(REQ-106)
export interface Config {
  sessionSecret: Buffer;
  databasePath: string;
  port: number;
}

// Cookie の署名(HMAC-SHA256)の鍵の最小の長さ。ハッシュ関数の出力と同じ長さとする(アーキテクチャ設計書 6章)。
// 鍵は暗号論的に安全な乱数から作る(例:node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))")
const MIN_SECRET_BYTES = 32;

// Strict-Transport-Security を付けるか(アーキテクチャ設計書 2.3)。公開環境で HSTS_ENABLED=true とした場合だけ有効にする。
// 設定の誤りで localhost に付かないよう、値は小文字の true だけを受け付ける
export function isHstsEnabled(env: Record<string, string | undefined>): boolean {
  return env.HSTS_ENABLED === "true";
}

// 設定が不正な場合は例外を出し、起動させない。例外のメッセージに秘密の値を含めない
export function loadConfig(env: Record<string, string | undefined>): Config {
  const secret = env.SESSION_SECRET;
  if (!secret) {
    throw new Error("環境変数 SESSION_SECRET が設定されていません。");
  }
  const sessionSecret = Buffer.from(secret, "utf8");
  if (sessionSecret.length < MIN_SECRET_BYTES) {
    throw new Error(`環境変数 SESSION_SECRET は ${MIN_SECRET_BYTES} バイト以上としてください。`);
  }
  return {
    sessionSecret,
    databasePath: env.DATABASE_PATH || "data/app.db",
    port: Number(env.PORT || "3000"),
  };
}

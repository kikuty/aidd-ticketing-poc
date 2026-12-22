import { serve } from "@hono/node-server";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createApp } from "./app.js";
import { isHstsEnabled, loadConfig, type Config } from "./config.js";
import { openServerDatabase } from "./startup.js";

const log = (level: string, message: string, fields: Record<string, unknown> = {}) =>
  console.log(JSON.stringify({ time: new Date().toISOString(), level, message, ...fields }));

// 設定が不正な場合(SESSION_SECRET が未設定又は32バイト未満等)は、起動せずに終了する(REQ-106)
let config: Config;
try {
  config = loadConfig(process.env);
} catch (error) {
  log("error", error instanceof Error ? error.message : String(error));
  process.exit(1);
}

// DB を開き、未適用のマイグレーションを適用する(アーキテクチャ設計書 9章)
const databasePath = resolve(config.databasePath);
mkdirSync(dirname(databasePath), { recursive: true });
const database = openServerDatabase(databasePath, log);
if (!database) process.exit(1);
const { db } = database;
const hsts = isHstsEnabled(process.env);
const app = createApp({ db, secret: config.sessionSecret, now: Date.now, hsts });

// HSTS の有効・無効を起動時に出力し、公開環境での設定の誤り(HSTS_ENABLED=1 等)に気付けるようにする
serve({ fetch: app.fetch, port: config.port }, (info) => {
  log("info", "server started", { port: info.port, hsts });
});

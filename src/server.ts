import { serve } from "@hono/node-server";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createApp } from "./app.js";
import { isHstsEnabled, loadConfig, type Config } from "./config.js";
import { openDatabase } from "./db/client.js";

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
const { db } = openDatabase(databasePath);
const app = createApp({ db, secret: config.sessionSecret, now: Date.now, hsts: isHstsEnabled(process.env) });

serve({ fetch: app.fetch, port: config.port }, (info) => {
  log("info", "server started", { port: info.port });
});

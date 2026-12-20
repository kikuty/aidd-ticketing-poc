import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { loadConfig, type Config } from "./config.js";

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

serve({ fetch: createApp().fetch, port: config.port }, (info) => {
  log("info", "server started", { port: info.port });
});

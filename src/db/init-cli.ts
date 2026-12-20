// 初期化コマンド(npm run db:init)。DB ファイルの場所は環境変数 DATABASE_PATH で指定する(既定は data/app.db)
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { openDatabase } from "./client.js";
import { initializeDatabase } from "./init.js";

const path = resolve(process.env.DATABASE_PATH || "data/app.db");
mkdirSync(dirname(path), { recursive: true });
const { sqlite, db } = openDatabase(path);
try {
  initializeDatabase(db);
  console.log(`DB を初期データの状態に戻しました:${path}`);
} catch (error) {
  // 失敗した場合、トランザクションにより DB は初期化前の状態のまま残る
  console.error("DB の初期化に失敗しました。DB は初期化前の状態のままです。");
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
} finally {
  sqlite.close();
}

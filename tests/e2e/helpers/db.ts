// E2E 専用の DB(data/e2e.db)を初期データの状態に戻す。購入を確定するテストは残席・購入済みの枚数を変えるため、
// テストの前後で呼び、他のテストの期待値(初期データの残席)に影響しないようにする。
// 実行中のサーバと同じ DB ファイルを書き換えるため、E2E は1つのワーカーで順に実行する(playwright.config.ts)
import { openDatabase } from "../../../src/db/client.js";
import { initializeDatabase } from "../../../src/db/init.js";

export function resetDatabase(): void {
  const { sqlite, db } = openDatabase("data/e2e.db");
  try {
    initializeDatabase(db);
  } finally {
    sqlite.close();
  }
}

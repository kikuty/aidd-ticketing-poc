// DB への接続(ADR-0005)。接続のたびに外部キーの制約を有効にし、未適用のマイグレーションを適用する
import BetterSqlite3 from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { fileURLToPath } from "node:url";
import * as schema from "./schema.js";

// src/db/ と dist/db/ のどちらから読み込んでも、リポジトリ直下の drizzle/ を指す
const MIGRATIONS_FOLDER = fileURLToPath(new URL("../../drizzle", import.meta.url));

export function openDatabase(path: string) {
  const sqlite = new BetterSqlite3(path);
  // better-sqlite3 は既定で有効にしているが、設計の規則(データモデル 3章)として明示する
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle({ client: sqlite, schema });
  migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return { sqlite, db };
}

export type Database = ReturnType<typeof openDatabase>;

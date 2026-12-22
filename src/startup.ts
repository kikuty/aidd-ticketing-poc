// サーバの起動時の処理(src/server.ts から呼ぶ)。テストできるよう、標準出力への記録は引数で受け取る
import { openDatabase, type Database } from "./db/client.js";

export type StartupLog = (level: string, message: string, fields?: Record<string, unknown>) => void;

// DB を開き、未適用のマイグレーションを適用する。開けない場合は記録して undefined を返す(#54 A5 の仮の実装)
export function openServerDatabase(databasePath: string, log: StartupLog): Database | undefined {
  void databasePath;
  void log;
  return undefined;
}

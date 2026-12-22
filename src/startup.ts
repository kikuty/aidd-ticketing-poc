// サーバの起動時の処理(src/server.ts から呼ぶ)。テストできるよう、標準出力への記録は引数で受け取る
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { openDatabase, type Database } from "./db/client.js";

export type StartupLog = (level: string, message: string, fields?: Record<string, unknown>) => void;

// DB のディレクトリを作成して DB を開き、未適用のマイグレーションを適用する(アーキテクチャ設計書 9章)。開けない場合は、エラーの種類だけを1行で記録し、
// undefined を返す。例外のメッセージ(パス、SQL)は記録しない(REQ-110、#54 A5)
export function openServerDatabase(databasePath: string, log: StartupLog): Database | undefined {
  try {
    mkdirSync(dirname(databasePath), { recursive: true });
    return openDatabase(databasePath);
  } catch (error) {
    log("error", "DB を開けませんでした。DATABASE_PATH の設定とファイルの状態を確認してください。", {
      errorType: error instanceof Error ? error.name : "unknown",
    });
    return undefined;
  }
}

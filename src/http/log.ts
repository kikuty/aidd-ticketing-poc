// ログの出力(アーキテクチャ設計書 7.4)。標準出力に1行1件の JSON で出力する。
// パスワード、セッション ID、CSRF トークン、Cookie、リクエストの本文は出力しない(REQ-110)
import { createMiddleware } from "hono/factory";

export type WriteLog = (line: string) => void;

export const writeStdout: WriteLog = (line) => {
  process.stdout.write(`${line}\n`);
};

// スタックトレースのうち、呼出しの位置の行だけを返す。先頭の行(例外のメッセージ)には SQL や値が含まれ得るため除く
export function stackFrames(error: unknown): string[] {
  const stack = error instanceof Error ? (error.stack ?? "") : "";
  return stack
    .split("\n")
    .filter((line) => /^\s+at /.test(line))
    .map((line) => line.trim());
}

// リクエストごとに、日時・レベル・メソッド・パス・ステータスを1行で出力する。内部エラー(500 以上)の場合は、
// 共通のエラー処理が受けた例外の種類とスタックトレースを同じ行に加える。パスにクエリ文字列は含めない
export function requestLog(writeLog: WriteLog, now: () => number) {
  return createMiddleware(async (c, next) => {
    await next();
    const status = c.res.status;
    const failed = status >= 500;
    const entry: Record<string, unknown> = {
      time: new Date(now()).toISOString(),
      level: failed ? "error" : "info",
      method: c.req.method,
      path: c.req.path,
      status,
    };
    if (failed && c.error) {
      entry.errorType = c.error.name;
      entry.stack = stackFrames(c.error);
    }
    writeLog(JSON.stringify(entry));
  });
}

// ログの出力(アーキテクチャ設計書 7.4)。標準出力に1行1件の JSON で出力する。
// パスワード、セッション ID、CSRF トークン、Cookie、リクエストの本文は出力しない(REQ-110)
import { createMiddleware } from "hono/factory";

export type WriteLog = (line: string) => void;

export const writeStdout: WriteLog = (line) => {
  process.stdout.write(`${line}\n`);
};

// スタックトレースのうち、呼出しの位置の行だけを返す。先頭の例外のメッセージには SQL や値が含まれ得るため、
// 複数行のメッセージ(値に改行を含む場合)も含めて、メッセージの部分を長さで取り除いてから行を選ぶ
export function stackFrames(error: unknown): string[] {
  if (!(error instanceof Error)) return [];
  const stack = error.stack ?? "";
  const head = `${error.name}: ${error.message}`;
  return (stack.startsWith(head) ? stack.slice(head.length) : stack.slice(stack.indexOf("\n    at ") + 1 || stack.length))
    .split("\n")
    .filter((line) => /^\s+at /.test(line))
    .map((line) => line.trim());
}

// パスのうち購入トークンの部分を伏せる(確認画面の URL に含まれる。4章 R7)
export const maskPath = (path: string) => path.replace(/^\/purchase\/confirm\/[^/]+$/, "/purchase/confirm/:token");

// リクエストごとに、日時・レベル・メソッド・パス・ステータスを1行で出力する。内部エラー(500 以上)の場合は、
// 共通のエラー処理が受けた例外の種類とスタックトレースを同じ行に加える。パスにクエリ文字列は含めない。
// 共通のエラー処理の中でさらに例外が起きた場合も、500 として出力してから例外を上へ渡す
export function requestLog(writeLog: WriteLog, now: () => number) {
  return createMiddleware(async (c, next) => {
    let thrown: Error | undefined;
    try {
      await next();
    } catch (error) {
      thrown = error instanceof Error ? error : new Error("non-error thrown");
      throw error;
    } finally {
      const status = thrown ? 500 : c.res.status;
      const failure = thrown ?? c.error;
      const entry: Record<string, unknown> = {
        time: new Date(now()).toISOString(),
        level: status >= 500 ? "error" : "info",
        method: c.req.method,
        path: maskPath(c.req.path),
        status,
      };
      if (status >= 500 && failure) {
        entry.errorType = failure.name;
        entry.stack = stackFrames(failure);
      }
      writeLog(JSON.stringify(entry));
    }
  });
}

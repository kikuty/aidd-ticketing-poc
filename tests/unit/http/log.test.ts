import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { maskPath, requestLog, stackFrames } from "../../../src/http/log.js";

// コードレビューの指摘への対応(REQ-110、TC-147 の補足)。ログに例外のメッセージ・購入トークンを出さず、
// 共通のエラー処理の中の例外も記録する
describe("ログの補助(アーキテクチャ設計書 7.4)", () => {
  it("REQ-110 複数行のメッセージが「    at 」で始まる行を含んでも、スタックトレースにメッセージを含めない", () => {
    const error = new Error("Failed query: select 1\nparams:\n    at secret-value-123");

    const frames = stackFrames(error);

    expect(frames.length).toBeGreaterThan(0);
    expect(frames.join("\n")).not.toContain("secret-value-123");
    expect(frames.every((line) => line.startsWith("at "))).toBe(true);
  });

  it("REQ-110 作成後にメッセージを書き換えた例外でも、元のメッセージをスタックトレースに含めない。呼出しの位置の行がなければ空", () => {
    const error = new Error("Failed query: select secret-value-456");
    void error.stack;
    error.message = "changed";

    expect(stackFrames(error).length).toBeGreaterThan(0);
    expect(stackFrames(error).join("\n")).not.toContain("secret-value-456");

    const noFrames = new Error("x");
    noFrames.stack = "Other: secret-value-789";
    expect(stackFrames(noFrames)).toEqual([]);
  });

  it("REQ-110 例外でない値には、スタックトレースを返さない", () => {
    expect(stackFrames("text")).toEqual([]);
  });

  it("REQ-110 確認画面のパスの購入トークンを伏せ、他のパスはそのまま返す", () => {
    expect(maskPath(`/purchase/confirm/${"a".repeat(32)}`)).toBe("/purchase/confirm/:token");
    expect(maskPath("/purchase/confirm")).toBe("/purchase/confirm");
    expect(maskPath("/sales")).toBe("/sales");
  });

  it("REQ-110 共通のエラー処理の中で例外が起きた場合も、500 のログを1行出力する", async () => {
    const lines: string[] = [];
    const app = new Hono();
    app.use("*", requestLog((line) => lines.push(line), () => 0));
    app.get("/boom", () => {
      throw new Error("first");
    });
    app.onError(() => {
      throw new Error("handler failed: select * from sessions");
    });

    // 例外はサーバ(@hono/node-server)へ渡り、500 で応答する
    await expect(app.request("/boom")).rejects.toThrow();

    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0] ?? "")).toMatchObject({ level: "error", method: "GET", path: "/boom", status: 500, errorType: "Error" });
    expect(lines[0]).not.toContain("select");
  });
});

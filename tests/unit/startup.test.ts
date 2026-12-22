import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openServerDatabase } from "../../src/startup.js";

// A5(#54):起動時に DB を開けない場合も、標準出力に1行の JSON で記録する(REQ-110)
describe("起動時の DB のエラー(REQ-110、アーキテクチャ設計書 7.4)", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "startup-"));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("REQ-110 DB のファイルの場所にディレクトリを指定すると、エラーを1件記録し、DB を返さない。記録に例外のメッセージ・パスを含めない", () => {
    const logs: { level: string; message: string; fields: Record<string, unknown> | undefined }[] = [];

    const result = openServerDatabase(dir, (level, message, fields) => logs.push({ level, message, fields }));

    expect(result).toBeUndefined();
    expect(logs).toHaveLength(1);
    expect(logs[0]?.level).toBe("error");
    expect(JSON.stringify(logs[0])).not.toContain(dir);
  });

  it("REQ-110 DB を開ける場合は、DB を返し、エラーを記録しない", () => {
    const logs: unknown[] = [];

    const result = openServerDatabase(join(dir, "app.db"), () => logs.push(1));

    expect(result).toBeDefined();
    expect(logs).toHaveLength(0);
    result?.sqlite.close();
  });
});

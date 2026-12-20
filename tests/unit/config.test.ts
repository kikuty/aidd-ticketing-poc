import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/config.js";

describe("設定の読込み(REQ-106)", () => {
  it("TC-143 REQ-106-1 SESSION_SECRET が未設定又は32バイト未満の場合は、例外を出す(起動しない)", () => {
    for (const env of [{}, { SESSION_SECRET: "" }, { SESSION_SECRET: "a".repeat(31) }, { SESSION_SECRET: "あ".repeat(10) }]) {
      expect(() => loadConfig(env)).toThrow(/SESSION_SECRET/);
    }
  });

  it("TC-143 例外のメッセージに SESSION_SECRET の値を含めない", () => {
    let message = "";
    try {
      loadConfig({ SESSION_SECRET: "short-secret-value" });
    } catch (error) {
      message = (error as Error).message;
    }

    expect(message).toContain("SESSION_SECRET");
    expect(message).not.toContain("short-secret-value");
  });

  it("REQ-106 32バイト以上の SESSION_SECRET を読み込み、DB の場所と待受けのポートには既定値がある", () => {
    const secret = "s".repeat(32);

    expect(loadConfig({ SESSION_SECRET: secret })).toEqual({
      sessionSecret: Buffer.from(secret),
      databasePath: "data/app.db",
      port: 3000,
    });
    expect(loadConfig({ SESSION_SECRET: secret, DATABASE_PATH: "/tmp/x.db", PORT: "3100" })).toMatchObject({
      databasePath: "/tmp/x.db",
      port: 3100,
    });
  });
});

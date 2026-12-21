import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../../src/app.js";
import { isHstsEnabled } from "../../../src/config.js";
import { openDatabase, type Database } from "../../../src/db/client.js";
import { initializeDatabase } from "../../../src/db/init.js";
import { TEST_ITERATIONS, TEST_SECRET, get } from "../helpers/app.js";

// Strict-Transport-Security(アーキテクチャ設計書 2.3、7.3)。公開環境でのみ、環境変数で有効にする
describe("Strict-Transport-Security(REQ-102)", () => {
  let database: Database;

  beforeEach(() => {
    database = openDatabase(":memory:");
    initializeDatabase(database.db, { iterations: TEST_ITERATIONS });
  });

  afterEach(() => {
    database.sqlite.close();
  });

  const appWith = (hsts?: boolean) =>
    createApp({ db: database.db, secret: TEST_SECRET, now: () => 0, iterations: TEST_ITERATIONS, writeLog: () => undefined, ...(hsts === undefined ? {} : { hsts }) });

  it("REQ-102 既定(開発者の端末・CI)では Strict-Transport-Security を付けない", async () => {
    for (const app of [appWith(), appWith(false)]) {
      expect((await get(app, "/login")).headers.get("strict-transport-security")).toBeNull();
    }
  });

  it("REQ-102 公開環境の設定で有効にすると、Strict-Transport-Security: max-age=31536000 を付ける", async () => {
    const app = appWith(true);

    for (const path of ["/login", "/sales", "/static/app.css"]) {
      expect((await get(app, path)).headers.get("strict-transport-security")).toBe("max-age=31536000");
    }
  });

  it("REQ-102 環境変数 HSTS_ENABLED が true の場合だけ有効にする", () => {
    expect(isHstsEnabled({ HSTS_ENABLED: "true" })).toBe(true);
    for (const value of [undefined, "", "false", "1", "TRUE", "yes"]) {
      expect(isHstsEnabled({ HSTS_ENABLED: value })).toBe(false);
    }
  });
});

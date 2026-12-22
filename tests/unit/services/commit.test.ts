import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import BetterSqlite3 from "better-sqlite3";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase, type Database } from "../../../src/db/client.js";
import { initializeDatabase } from "../../../src/db/init.js";
import { pendingPurchases, purchases, sessions, ticketTypes } from "../../../src/db/schema.js";
import { commitPurchase, createPendingPurchase } from "../../../src/services/sales.js";

const NOW = 1_797_000_000_000;
const SESSION = "s".repeat(64);

// ミューテーションテストで検出できなかった変異への対応(Issue #25)。購入の確定のトランザクション(アーキテクチャ設計書 5章、
// ADR-0004)のうち、通常の操作では起きない場合の動作を確かめる。2つ目の接続を使うため、一時ファイルの DB を用いる
describe("購入の確定のトランザクション(アーキテクチャ設計書 5章)", () => {
  let dir: string;
  let database: Database;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "commit-"));
    database = openDatabase(join(dir, "test.db"));
    initializeDatabase(database.db, { iterations: 1000 });
    database.db.insert(sessions).values({ idHash: SESSION, userId: 1, csrfToken: "c", createdAt: NOW, lastAccessedAt: NOW }).run();
  });

  afterEach(() => {
    database.sqlite.close();
    rmSync(dir, { recursive: true, force: true });
  });

  // 公演A の S席(券種 1、残席10)を2枚選んだ状態にし、購入トークンを返す
  function select(): string {
    const result = createPendingPurchase(database.db, { sessionIdHash: SESSION, userId: 1, selection: "1-1", quantity: "2", now: NOW });
    if (!result.ok) throw new Error("選択できない");
    return result.purchaseToken;
  }

  const commit = (purchaseToken: string, afterRead: () => void) =>
    commitPurchase(database.db, { sessionIdHash: SESSION, userId: 1, purchaseToken, now: NOW }, { afterRead });
  const remaining = () => database.db.select().from(ticketTypes).where(eq(ticketTypes.id, 1)).get()?.remaining;

  it("REQ-015 確定の開始時に書き込みのロックを取り、他の接続は書き込みのトランザクションを始められない", () => {
    const purchaseToken = select();
    const other = new BetterSqlite3(join(dir, "test.db"), { timeout: 0 });
    let attempt: unknown = "not attempted";

    try {
      const result = commit(purchaseToken, () => {
        try {
          other.exec("BEGIN IMMEDIATE");
          attempt = "started";
          other.exec("ROLLBACK");
        } catch (error) {
          attempt = error;
        }
      });
      expect(attempt).toMatchObject({ code: "SQLITE_BUSY" });
      expect(result).toEqual({ ok: true });
    } finally {
      other.close();
    }
  });

  it("REQ-015 残席の読み取り後に残席が減り、条件付きの更新が0件となった場合は、例外とし、トランザクション全体を取り消す", () => {
    const purchaseToken = select();

    // 確定の処理が残席(10)を読み取った後、同じ接続で残席を1にする。再確認は読み取った値で通るが、条件付きの更新は0件となる
    expect(() => commit(purchaseToken, () => database.db.update(ticketTypes).set({ remaining: 1 }).where(eq(ticketTypes.id, 1)).run())).toThrow();

    expect(remaining()).toBe(10);
    expect(database.db.select().from(purchases).all()).toHaveLength(0);
    expect(database.db.select().from(pendingPurchases).all()).toHaveLength(1);
  });
});

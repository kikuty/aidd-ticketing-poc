import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createAuthenticator } from "../../../src/auth/login.js";
import { hashPassword } from "../../../src/auth/password.js";
import { openDatabase, type Database } from "../../../src/db/client.js";
import { users } from "../../../src/db/schema.js";

const ITERATIONS = 1000;

// ミューテーションテストで検出できなかった変異への対応(Issue #25)。ユーザーID・パスワードの最大の文字数(64文字)の境界を確かめる。
// 64文字を超える値は、同じ値で登録された利用者がいても照合せずに M01 とする
describe("ログインの認証の入力の上限(REQ-022、アーキテクチャ設計書 6章)", () => {
  let database: Database;

  beforeEach(() => {
    database = openDatabase(":memory:");
  });

  afterEach(() => {
    database.sqlite.close();
  });

  const register = (id: number, loginId: string, password: string) =>
    database.db.insert(users).values({ id, loginId, passwordHash: hashPassword(password, ITERATIONS) }).run();

  it("REQ-022 ユーザーID・パスワードが64文字ちょうどの利用者はログインできる", () => {
    register(1, "u".repeat(64), "p".repeat(64));
    const authenticate = createAuthenticator(database.db, ITERATIONS);

    expect(authenticate("u".repeat(64), "p".repeat(64))).toEqual({ ok: true, userId: 1 });
  });

  it("REQ-022 ユーザーID 又はパスワードが65文字の場合は、同じ値で登録されていても M01", () => {
    register(1, "u".repeat(65), "p".repeat(10));
    register(2, "v".repeat(10), "q".repeat(65));
    const authenticate = createAuthenticator(database.db, ITERATIONS);

    expect(authenticate("u".repeat(65), "p".repeat(10))).toEqual({ ok: false, message: "M01" });
    expect(authenticate("v".repeat(10), "q".repeat(65))).toEqual({ ok: false, message: "M01" });
  });
});

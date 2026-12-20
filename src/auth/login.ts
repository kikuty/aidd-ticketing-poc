// ログインの認証(アーキテクチャ設計書 4章 R3、6章、ADR-0003)
import { eq } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { users } from "../db/schema.js";
import { DEFAULT_ITERATIONS, hashPassword, verifyPassword } from "./password.js";

// ユーザーID・パスワードの最大の文字数(REQ-022)。超える場合は M01 と同じ扱いとする
const MAX_LENGTH = 64;

export type LoginResult = { ok: true; userId: number } | { ok: false; message: "M01" | "M02" };

export function createAuthenticator(db: Database["db"], iterations = DEFAULT_ITERATIONS) {
  // 存在しないユーザーID の照合に用いるハッシュ値。初回の照合の時点で一度だけ計算する
  let dummyHash: string | undefined;

  return function authenticate(loginId: string, password: string): LoginResult {
    if (loginId === "" || password === "") return { ok: false, message: "M02" };
    if (loginId.length > MAX_LENGTH || password.length > MAX_LENGTH) return { ok: false, message: "M01" };
    // ユーザーID は大文字・小文字を区別して完全一致で検索する(SQLite の既定の照合順序 BINARY)
    const user = db.select({ id: users.id, passwordHash: users.passwordHash }).from(users).where(eq(users.loginId, loginId)).get();
    // 存在しないユーザーID でも同じ計算を行い、応答時間からユーザーID の有無を推測させない
    dummyHash ??= hashPassword("", iterations);
    const valid = verifyPassword(password, user?.passwordHash ?? dummyHash);
    return user && valid ? { ok: true, userId: user.id } : { ok: false, message: "M01" };
  };
}

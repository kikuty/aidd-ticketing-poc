// パスワードのハッシュ化と照合(ADR-0003、データモデル 3.1)
// PBKDF2-HMAC-SHA256。保存形式は pbkdf2_sha256$<反復回数>$<ソルト(Base64)>$<ハッシュ値(Base64)>
import { pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto";

const ALGORITHM = "pbkdf2_sha256";
const DIGEST = "sha256";
export const DEFAULT_ITERATIONS = 600_000;
const SALT_BYTES = 16; // 128ビット
const KEY_BYTES = 32;
// 照合で受け付ける反復回数の上限。node:crypto の上限(2^31-1)より十分小さく、既定値の約16倍
const MAX_ITERATIONS = 10_000_000;

// パスワードをハッシュ化する。反復回数は、テストでのみ小さくする(アーキテクチャ設計書 9章)
export function hashPassword(password: string, iterations = DEFAULT_ITERATIONS): string {
  const salt = randomBytes(SALT_BYTES);
  const key = pbkdf2Sync(password, salt, iterations, KEY_BYTES, DIGEST);
  return [ALGORITHM, String(iterations), salt.toString("base64"), key.toString("base64")].join("$");
}

// 保存されたハッシュ値と照合する。保存形式が壊れている場合は、例外を出さずに失敗とする
export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 4) {
    return false;
  }
  const [algorithm, iterationsText, saltText, keyText] = parts as [string, string, string, string];
  if (algorithm !== ALGORITHM || !/^[1-9][0-9]*$/.test(iterationsText)) {
    return false;
  }
  const iterations = Number(iterationsText);
  const salt = Buffer.from(saltText, "base64");
  const expected = Buffer.from(keyText, "base64");
  if (iterations > MAX_ITERATIONS || salt.length !== SALT_BYTES || expected.length !== KEY_BYTES) {
    return false;
  }
  const actual = pbkdf2Sync(password, salt, iterations, KEY_BYTES, DIGEST);
  // 比較にかかる時間から一致した位置を推測されないよう、一定時間で比較する
  return timingSafeEqual(actual, expected);
}

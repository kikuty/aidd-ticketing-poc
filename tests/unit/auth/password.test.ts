import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../../../src/auth/password.js";

describe("パスワードのハッシュ化(ADR-0003)", () => {
  it("TC-018 REQ-101-1 既定の反復回数でハッシュ化し、平文を含まず、正しいパスワードだけが照合に成功する", () => {
    const hash = hashPassword("demo-pass-1");

    expect(hash.startsWith("pbkdf2_sha256$600000$")).toBe(true);
    expect(hash).not.toContain("demo-pass-1");
    expect(verifyPassword("demo-pass-1", hash)).toBe(true);
    expect(verifyPassword("demo-pass-2", hash)).toBe(false);
  });

  it("TC-019 REQ-101-1 同じパスワードを2回ハッシュ化すると、ソルトが異なるため値が異なる", () => {
    const first = hashPassword("demo-pass-1", 1000);
    const second = hashPassword("demo-pass-1", 1000);

    expect(first).not.toBe(second);
  });

  it("TC-020 保存された反復回数で照合する", () => {
    const hash = hashPassword("demo-pass-1", 1000);

    expect(hash.startsWith("pbkdf2_sha256$1000$")).toBe(true);
    expect(verifyPassword("demo-pass-1", hash)).toBe(true);
  });

  // TC 一覧への追加:保存形式が壊れている場合は、例外を出さずに照合失敗とする
  it("REQ-101 保存形式が壊れたハッシュ値との照合は失敗する", () => {
    const valid = hashPassword("demo-pass-1", 1000);
    const [, iterations, salt, digest] = valid.split("$");
    const broken = [
      "",
      "demo-pass-1",
      ["md5", iterations, salt, digest].join("$"),
      ["pbkdf2_sha256", "abc", salt, digest].join("$"),
      ["pbkdf2_sha256", "0", salt, digest].join("$"),
      ["pbkdf2_sha256", iterations, salt].join("$"),
      ["pbkdf2_sha256", iterations, salt, digest, "extra"].join("$"),
      ["pbkdf2_sha256", iterations, salt, "AAAA"].join("$"),
    ];
    for (const stored of broken) {
      expect(verifyPassword("demo-pass-1", stored)).toBe(false);
    }
  });
});

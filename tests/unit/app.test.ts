import { describe, expect, it } from "vitest";
import { createTestApp } from "./helpers/app.js";

// Issue 1 のひな形のテスト。GET / の本来の動作(R1)は Issue 5 で TC-053 に置き換える
describe("アプリケーションのひな形", () => {
  it("GET / は 200 で日本語の HTML を返す", async () => {
    const res = await createTestApp().app.request("/");

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/^text\/html/);
    const html = await res.text();
    expect(html).toContain('<html lang="ja">');
    expect(html).toContain("<title>チケット発券システム</title>");
  });
});

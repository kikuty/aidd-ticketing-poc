import { createHash, createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSessionStore, SESSION_TIMEOUT_MS } from "../../../src/auth/session.js";
import { openDatabase, type Database } from "../../../src/db/client.js";
import { sessions, users } from "../../../src/db/schema.js";

// テスト用の鍵(32バイト)。本番の鍵は環境変数 SESSION_SECRET から読み込む(REQ-106)
const SECRET = Buffer.alloc(32, "k");

describe("セッションの管理(アーキテクチャ設計書 6章、ADR-0002)", () => {
  let database: Database;
  let now: number;

  const store = (secret = SECRET) => createSessionStore({ db: database.db, secret, now: () => now });
  const rows = () => database.db.select().from(sessions).all();

  beforeEach(() => {
    database = openDatabase(":memory:");
    database.db.insert(users).values({ id: 1, loginId: "user1", passwordHash: "pbkdf2_sha256$1000$AAAA$AAAA" }).run();
    now = 1_797_000_000_000;
  });

  afterEach(() => {
    database.sqlite.close();
  });

  it("REQ-102 匿名のセッションを発行し、Cookie の値で読み込める", () => {
    const { cookie, session } = store().start();

    expect(session.userId).toBeNull();
    expect(session.csrfToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(store().load(cookie)).toEqual(session);
  });

  it("TC-065 REQ-102 DB にはセッション ID の SHA-256 のハッシュ値だけを保存し、セッション ID そのものは保存しない", () => {
    const { cookie } = store().start();
    const sessionId = cookie.split(".")[0]!;

    expect(sessionId).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(rows()).toHaveLength(1);
    expect(rows()[0]!.idHash).toBe(createHash("sha256").update(sessionId).digest("hex"));
    expect(JSON.stringify(rows())).not.toContain(sessionId);
  });

  it("REQ-006-1 最後のリクエストから 300,000 ミリ秒ちょうどは有効、300,001 ミリ秒で失効し、行を削除する", () => {
    const first = store().start();
    const second = store().start();

    now += SESSION_TIMEOUT_MS;
    expect(store().load(first.cookie)).not.toBeNull();

    now += 1;
    expect(store().load(second.cookie)).toBeNull();
    expect(rows().map((row) => row.idHash)).toEqual([first.session.idHash]);
  });

  it("REQ-006-2 リクエストのたびに最終アクセス日時を更新し、4分ごとの操作では失効しない", () => {
    const { cookie } = store().start();

    for (let i = 0; i < 3; i++) {
      now += 240_000;
      expect(store().load(cookie)).not.toBeNull();
    }
    expect(rows()[0]!.lastAccessedAt).toBe(now);
  });

  it("REQ-102 署名の改変、別の鍵による署名、存在しないセッション ID、形式の誤った値は、セッションとして読み込まない", () => {
    const { cookie } = store().start();
    const [id, signature] = cookie.split(".") as [string, string];
    const flip = (text: string) => `${text.slice(0, -1)}${text.endsWith("A") ? "B" : "A"}`;
    const sign = (key: Buffer, value: string) => createHmac("sha256", key).update(value).digest("base64url");
    const unknownId = "A".repeat(43);

    expect(store().load(cookie)).not.toBeNull();
    for (const value of [
      `${id}.${flip(signature)}`,
      `${flip(id)}.${signature}`,
      `${id}.${sign(Buffer.alloc(32, "x"), id)}`,
      `${unknownId}.${sign(SECRET, unknownId)}`,
      "",
      "abc",
      `${cookie}.extra`,
      undefined,
    ]) {
      expect(store().load(value)).toBeNull();
    }
  });

  it("REQ-102-2 ログインの成功時に、古いセッションを削除し、購入者 ID を持つ新しいセッションを発行する", () => {
    const before = store().start();

    const after = store().regenerate(before.session, 1);

    expect(after.cookie).not.toBe(before.cookie);
    expect(after.session.userId).toBe(1);
    expect(after.session.csrfToken).not.toBe(before.session.csrfToken);
    expect(store().load(after.cookie)).toEqual(after.session);
    expect(store().load(before.cookie)).toBeNull();
    expect(rows()).toHaveLength(1);
  });

  it("REQ-005 ログアウトでセッションを削除する", () => {
    const { cookie, session } = store().regenerate(null, 1);
    expect(store().load(cookie)).not.toBeNull();

    store().destroy(session);

    expect(store().load(cookie)).toBeNull();
    expect(rows()).toHaveLength(0);
  });
  it("TC-088 メッセージ(ID と数値)を保存し、1回だけ取り出せる。値のないメッセージも扱える", () => {
    const { session } = store().start();

    store().setFlash(session, "M05", 3);
    expect(store().takeFlash(session)).toEqual({ id: "M05", value: 3 });
    expect(store().takeFlash(session)).toBeNull();

    store().setFlash(session, "M03");
    expect(store().takeFlash(session)).toEqual({ id: "M03", value: null });
  });

  it("メッセージは保存したセッションだけから取り出せ、後から保存したもので上書きする", () => {
    const first = store().start().session;
    const second = store().start().session;

    store().setFlash(first, "M05", 3);
    store().setFlash(first, "M06", 2);

    expect(store().takeFlash(second)).toBeNull();
    expect(store().takeFlash(first)).toEqual({ id: "M06", value: 2 });
  });
});

// ミューテーションテストで検出できなかった変異への対応(Issue #25)
describe("セッションの Cookie の形式と完了の記録(アーキテクチャ設計書 6章)", () => {
  let database: Database;
  const now = 1_797_000_000_000;
  const store = () => createSessionStore({ db: database.db, secret: SECRET, now: () => now });

  beforeEach(() => {
    database = openDatabase(":memory:");
  });

  afterEach(() => {
    database.sqlite.close();
  });

  it("REQ-102 正しい Cookie の値の前に文字を加えた値は、セッションとして読み込まない", () => {
    const { cookie } = store().start();

    expect(store().load(cookie)).not.toBeNull();
    expect(store().load(`x${cookie}`)).toBeNull();
  });

  it("REQ-016 削除されたセッションには、完了の記録がないとする", () => {
    const { session } = store().start();
    store().destroy(session);

    expect(store().hasCompleted(session)).toBe(false);
  });
});

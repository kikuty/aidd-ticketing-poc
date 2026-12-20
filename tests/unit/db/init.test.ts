import { asc } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verifyPassword } from "../../../src/auth/password.js";
import { openDatabase, type Database } from "../../../src/db/client.js";
import { initializeDatabase } from "../../../src/db/init.js";
import { SEED, type SeedData } from "../../../src/db/seed-data.js";
import { pendingPurchases, purchases, sessions, shows, ticketTypes, users } from "../../../src/db/schema.js";

// 期待値は要件定義書7章から直接書き写す(初期データの定数を参照すると、定数の誤りを検出できないため)
const EXPECTED_SHOWS = [
  { id: 1, name: "公演A", displayOrder: 1 },
  { id: 2, name: "公演B", displayOrder: 2 },
  { id: 3, name: "公演C", displayOrder: 3 },
];
const EXPECTED_TICKET_TYPES = [
  { id: 1, showId: 1, name: "S席", price: 25000, remaining: 10, displayOrder: 1 },
  { id: 2, showId: 1, name: "A席", price: 6000, remaining: 20, displayOrder: 2 },
  { id: 3, showId: 2, name: "S席", price: 8000, remaining: 0, displayOrder: 1 },
  { id: 4, showId: 2, name: "A席", price: 5500, remaining: 3, displayOrder: 2 },
  { id: 5, showId: 2, name: "学生", price: 3000, remaining: 1, displayOrder: 3 },
  { id: 6, showId: 3, name: "一般", price: 4000, remaining: 50, displayOrder: 1 },
  { id: 7, showId: 3, name: "招待", price: 0, remaining: 5, displayOrder: 2 },
];
const EXPECTED_USERS = [
  { loginId: "user1", password: "demo-pass-1" },
  { loginId: "user2", password: "demo-pass-2" },
  { loginId: "user3", password: "demo-pass-3" },
];
const TEST_ITERATIONS = 1000; // テストの実行時間を短くするため、反復回数を下げる(アーキテクチャ設計書 9章)

describe("DB の初期化(REQ-023、REQ-024)", () => {
  let database: Database;

  beforeEach(() => {
    database = openDatabase(":memory:");
  });

  afterEach(() => {
    database.sqlite.close();
  });

  const expectInitialState = () => {
    const { db } = database;
    expect(db.select().from(shows).orderBy(asc(shows.id)).all()).toEqual(EXPECTED_SHOWS);
    expect(db.select().from(ticketTypes).orderBy(asc(ticketTypes.id)).all()).toEqual(EXPECTED_TICKET_TYPES);
    expect(db.select({ loginId: users.loginId }).from(users).orderBy(asc(users.id)).all()).toEqual(
      EXPECTED_USERS.map(({ loginId }) => ({ loginId })),
    );
    expect(db.select().from(purchases).all()).toHaveLength(0);
    expect(db.select().from(sessions).all()).toHaveLength(0);
    expect(db.select().from(pendingPurchases).all()).toHaveLength(0);
  };

  // 購入3件、セッション、選択があり、残席が減った状態を作る
  const makeUsedState = () => {
    const { db } = database;
    db.update(ticketTypes).set({ remaining: 7 }).run();
    for (const [index, ticketTypeId] of [1, 2, 6].entries()) {
      const unitPrice = EXPECTED_TICKET_TYPES[ticketTypeId - 1]!.price;
      db.insert(purchases)
        .values({ userId: 1, ticketTypeId, quantity: 1, unitPrice, totalPrice: unitPrice, purchasedAt: 1_797_000_000_000 + index, purchaseToken: `token-${index}` })
        .run();
    }
    db.insert(sessions).values({ idHash: "session-1", userId: 1, csrfToken: "csrf", createdAt: 1, lastAccessedAt: 1 }).run();
    db.insert(pendingPurchases).values({ purchaseToken: "pending-1", sessionIdHash: "session-1", ticketTypeId: 1, quantity: 1, createdAt: 1 }).run();
  };

  it("TC-030 REQ-024-1 初期化すると、公演・券種・購入者が要件定義書7章のとおり登録され、購入・セッション・選択は0件となる", () => {
    initializeDatabase(database.db, { iterations: TEST_ITERATIONS });

    expectInitialState();
  });

  it("TC-031 REQ-024-1 初期化の後、user1〜user3 は要件定義書7.2 のパスワードで照合に成功する", () => {
    initializeDatabase(database.db, { iterations: TEST_ITERATIONS });

    const stored = database.db.select().from(users).orderBy(asc(users.id)).all();
    expect(stored).toHaveLength(3);
    for (const [index, { password }] of EXPECTED_USERS.entries()) {
      expect(verifyPassword(password, stored[index]!.passwordHash)).toBe(true);
    }
  });

  it("TC-032 REQ-101-1 初期化の後、パスワードのハッシュ値は平文と一致せず、所定の形式である", () => {
    initializeDatabase(database.db, { iterations: TEST_ITERATIONS });

    const stored = database.db.select().from(users).orderBy(asc(users.id)).all();
    expect(stored).toHaveLength(3);
    for (const [index, { password }] of EXPECTED_USERS.entries()) {
      expect(stored[index]!.passwordHash).not.toContain(password);
      expect(stored[index]!.passwordHash.startsWith("pbkdf2_sha256$")).toBe(true);
    }
  });

  // TC 一覧への追加:反復回数を指定しない場合は、既定の 600,000 回でハッシュ化する(ADR-0003)
  it("REQ-101-1 反復回数を指定しない初期化では、既定の反復回数でハッシュ化する", () => {
    initializeDatabase(database.db);

    const stored = database.db.select().from(users).all();
    expect(stored).toHaveLength(3);
    for (const user of stored) {
      expect(user.passwordHash.startsWith("pbkdf2_sha256$600000$")).toBe(true);
    }
  });

  it("TC-033 REQ-023-1 購入・セッション・選択がある状態で初期化すると、初期データの状態に戻る", () => {
    initializeDatabase(database.db, { iterations: TEST_ITERATIONS });
    makeUsedState();

    initializeDatabase(database.db, { iterations: TEST_ITERATIONS });

    expectInitialState();
  });

  it("TC-034 REQ-023-1 初期状態のまま初期化しても、初期データの状態のままである", () => {
    initializeDatabase(database.db, { iterations: TEST_ITERATIONS });

    initializeDatabase(database.db, { iterations: TEST_ITERATIONS });

    expectInitialState();
  });

  it("TC-035 REQ-023-2 初期データの登録の途中で失敗した場合、例外が通知され、購入・残席は初期化前のまま残る", () => {
    initializeDatabase(database.db, { iterations: TEST_ITERATIONS });
    makeUsedState();
    // 公演名が重複する初期データを渡し、公演の登録の途中で一意制約の違反を起こす
    const broken: SeedData = { ...SEED, shows: [...SEED.shows, { ...SEED.shows[0]!, id: 99, displayOrder: 99 }] };

    expect(() => initializeDatabase(database.db, { iterations: TEST_ITERATIONS, seed: broken })).toThrow(
      /UNIQUE constraint failed/,
    );

    const { db } = database;
    expect(db.select().from(purchases).all()).toHaveLength(3);
    expect(db.select({ remaining: ticketTypes.remaining }).from(ticketTypes).all()).toEqual(
      EXPECTED_TICKET_TYPES.map(() => ({ remaining: 7 })),
    );
    expect(db.select().from(sessions).all()).toHaveLength(1);
  });
});

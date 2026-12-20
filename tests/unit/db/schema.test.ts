import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase, type Database } from "../../../src/db/client.js";
import { purchases, shows, ticketTypes, users } from "../../../src/db/schema.js";

// DB の制約により、不整合なデータの登録・更新を防ぐことを確かめる(データモデル 3章)
describe("DB の制約(データモデル 3章)", () => {
  let database: Database;

  beforeEach(() => {
    database = openDatabase(":memory:");
    const { db } = database;
    db.insert(users).values({ id: 1, loginId: "user1", passwordHash: "pbkdf2_sha256$1000$AAAA$AAAA" }).run();
    db.insert(shows).values({ id: 1, name: "公演A", displayOrder: 1 }).run();
    db.insert(ticketTypes).values({ id: 1, showId: 1, name: "S席", price: 25000, remaining: 10, displayOrder: 1 }).run();
  });

  afterEach(() => {
    database.sqlite.close();
  });

  const purchase = (overrides: Partial<typeof purchases.$inferInsert> = {}) => ({
    userId: 1,
    ticketTypeId: 1,
    quantity: 2,
    unitPrice: 25000,
    totalPrice: 50000,
    purchasedAt: 1_797_000_000_000,
    purchaseToken: "token-1",
    ...overrides,
  });

  it("TC-036 残席を負の値に更新できない", () => {
    expect(() => database.db.update(ticketTypes).set({ remaining: -1 }).where(eq(ticketTypes.id, 1)).run()).toThrow(
      /CHECK constraint failed/,
    );
  });

  it("TC-036 枚数が5の購入を登録できない", () => {
    expect(() => database.db.insert(purchases).values(purchase({ quantity: 5, totalPrice: 125000 })).run()).toThrow(
      /CHECK constraint failed/,
    );
  });

  it("TC-036 合計金額が単価×枚数と異なる購入を登録できない", () => {
    expect(() => database.db.insert(purchases).values(purchase({ totalPrice: 49999 })).run()).toThrow(
      /CHECK constraint failed/,
    );
  });

  it("TC-036 同じ購入トークンの購入を2件登録できない", () => {
    database.db.insert(purchases).values(purchase()).run();

    expect(() => database.db.insert(purchases).values(purchase({ quantity: 1, totalPrice: 25000 })).run()).toThrow(
      /UNIQUE constraint failed/,
    );
  });

  // TC 一覧への追加:外部キーの制約が有効であること(データモデル 3章の共通の規則)
  it("存在しない購入者の購入を登録できない", () => {
    expect(() => database.db.insert(purchases).values(purchase({ userId: 999 })).run()).toThrow(
      /FOREIGN KEY constraint failed/,
    );
  });

  // コードレビューの指摘による追加:SQLite は INTEGER の列にも小数・文字列を保存できるため、型も制約で確かめる
  it("整数でない枚数・金額・残席は登録・更新できない", () => {
    const { db } = database;
    expect(() => db.insert(purchases).values(purchase({ quantity: 2.5, totalPrice: 62500 })).run()).toThrow(
      /CHECK constraint failed/,
    );
    expect(() => db.insert(purchases).values(purchase({ unitPrice: 0.5, quantity: 2, totalPrice: 1 })).run()).toThrow(
      /CHECK constraint failed/,
    );
    expect(() => db.update(ticketTypes).set({ remaining: 1.5 }).where(eq(ticketTypes.id, 1)).run()).toThrow(
      /CHECK constraint failed/,
    );
    expect(() => db.update(ticketTypes).set({ price: 0.5 }).where(eq(ticketTypes.id, 1)).run()).toThrow(
      /CHECK constraint failed/,
    );
  });

  // 制約の確認に用いる正常なデータが登録できること(上記のテストが別の理由で失敗していないことの確認)
  it("制約を満たす購入は登録できる", () => {
    database.db.insert(purchases).values(purchase()).run();

    expect(database.db.select().from(purchases).all()).toHaveLength(1);
  });
});

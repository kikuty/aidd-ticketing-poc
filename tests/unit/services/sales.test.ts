import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase, type Database } from "../../../src/db/client.js";
import { initializeDatabase } from "../../../src/db/init.js";
import { shows, ticketTypes } from "../../../src/db/schema.js";
import { listShows } from "../../../src/services/sales.js";

// 期待値は要件定義書7章から直接書き写す
const EXPECTED = [
  {
    id: 1,
    name: "公演A",
    ticketTypes: [
      { id: 1, name: "S席", price: 25000, remaining: 10 },
      { id: 2, name: "A席", price: 6000, remaining: 20 },
    ],
  },
  {
    id: 2,
    name: "公演B",
    ticketTypes: [
      { id: 3, name: "S席", price: 8000, remaining: 0 },
      { id: 4, name: "A席", price: 5500, remaining: 3 },
      { id: 5, name: "学生", price: 3000, remaining: 1 },
    ],
  },
  {
    id: 3,
    name: "公演C",
    ticketTypes: [
      { id: 6, name: "一般", price: 4000, remaining: 50 },
      { id: 7, name: "招待", price: 0, remaining: 5 },
    ],
  },
];

describe("販売画面の一覧の読込み(アーキテクチャ設計書 3章)", () => {
  let database: Database;

  beforeEach(() => {
    database = openDatabase(":memory:");
    initializeDatabase(database.db, { iterations: 1000 });
  });

  afterEach(() => {
    database.sqlite.close();
  });

  it("REQ-007-1 公演ごとに券種・料金・残席を、公演と券種の表示順に返す", () => {
    expect(listShows(database.db)).toEqual(EXPECTED);
  });

  it("REQ-007-1 並び順は ID ではなく表示順(display_order)による", () => {
    const { db } = database;
    // 一意制約に触れないよう、いったん退避の値を経由して入れ替える
    db.update(shows).set({ displayOrder: 99 }).where(eq(shows.id, 1)).run();
    db.update(shows).set({ displayOrder: 1 }).where(eq(shows.id, 3)).run();
    db.update(shows).set({ displayOrder: 3 }).where(eq(shows.id, 1)).run();
    db.update(ticketTypes).set({ displayOrder: 99 }).where(eq(ticketTypes.id, 1)).run();
    db.update(ticketTypes).set({ displayOrder: 1 }).where(eq(ticketTypes.id, 2)).run();
    db.update(ticketTypes).set({ displayOrder: 2 }).where(eq(ticketTypes.id, 1)).run();

    const result = listShows(db);

    expect(result.map((show) => show.name)).toEqual(["公演C", "公演B", "公演A"]);
    expect(result[2]?.ticketTypes.map((type) => type.id)).toEqual([2, 1]);
  });

  it("残席の変化を読み込みのたびに反映する", () => {
    database.db.update(ticketTypes).set({ remaining: 0 }).where(eq(ticketTypes.id, 2)).run();

    expect(listShows(database.db)[0]?.ticketTypes[1]?.remaining).toBe(0);
  });
});

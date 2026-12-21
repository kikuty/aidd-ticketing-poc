import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openDatabase, type Database } from "../../../src/db/client.js";
import { initializeDatabase } from "../../../src/db/init.js";
import { purchases } from "../../../src/db/schema.js";
import { listPurchaseHistory } from "../../../src/services/history.js";

describe("購入履歴の取得(アーキテクチャ設計書 4章 R11、7.1)", () => {
  let database: Database;

  beforeEach(() => {
    database = openDatabase(":memory:");
    initializeDatabase(database.db, { iterations: 1000 });
  });

  afterEach(() => {
    database.sqlite.close();
  });

  // 購入を直接登録する(購入日時は注入した時刻)
  function purchase(id: number, userId: number, ticketTypeId: number, quantity: number, unitPrice: number, purchasedAt: number) {
    database.db
      .insert(purchases)
      .values({ id, userId, ticketTypeId, quantity, unitPrice, totalPrice: unitPrice * quantity, purchasedAt, purchaseToken: String(id).padStart(32, "0") })
      .run();
  }

  it("TC-037 REQ-020-1 user1 と user2 の購入がある状態で、user1 の購入だけを、購入日時と購入 ID の降順で、1回の問合せで返す", () => {
    purchase(1, 1, 1, 1, 25000, 1_000);
    purchase(2, 2, 2, 2, 6000, 2_000);
    purchase(3, 1, 7, 2, 0, 3_000);
    purchase(4, 1, 4, 1, 5500, 3_000);
    const prepare = vi.spyOn(database.sqlite, "prepare");

    const rows = listPurchaseHistory(database.db, 1);

    expect(rows).toEqual([
      { id: 4, purchasedAt: 3_000, showName: "公演B", ticketTypeName: "A席", quantity: 1, totalPrice: 5500 },
      { id: 3, purchasedAt: 3_000, showName: "公演C", ticketTypeName: "招待", quantity: 2, totalPrice: 0 },
      { id: 1, purchasedAt: 1_000, showName: "公演A", ticketTypeName: "S席", quantity: 1, totalPrice: 25000 },
    ]);
    expect(prepare).toHaveBeenCalledTimes(1);
  });

  it("REQ-019 購入がない購入者には、空の一覧を返す", () => {
    purchase(1, 2, 1, 1, 25000, 1_000);

    expect(listPurchaseHistory(database.db, 1)).toEqual([]);
  });
});

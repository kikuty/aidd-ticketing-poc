// 購入履歴の取得(アーキテクチャ設計書 4章 R11)
import { desc, eq } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { purchases, shows, ticketTypes } from "../db/schema.js";

export interface PurchaseHistoryRow {
  id: number;
  purchasedAt: number;
  showName: string;
  ticketTypeName: string;
  quantity: number;
  totalPrice: number;
}

// ログイン中の購入者の購入を、購入日時の降順(同じ日時は購入 ID の降順)で返す(REQ-019、7.1)。
// 検索の条件はセッションの購入者 ID だけとし、URL・リクエストの値を使わない(REQ-020)。公演・券種は結合して1回で取得する
export function listPurchaseHistory(db: Database["db"], userId: number): PurchaseHistoryRow[] {
  return db
    .select({
      id: purchases.id,
      purchasedAt: purchases.purchasedAt,
      showName: shows.name,
      ticketTypeName: ticketTypes.name,
      quantity: purchases.quantity,
      totalPrice: purchases.totalPrice,
    })
    .from(purchases)
    .innerJoin(ticketTypes, eq(purchases.ticketTypeId, ticketTypes.id))
    .innerJoin(shows, eq(ticketTypes.showId, shows.id))
    .where(eq(purchases.userId, userId))
    .orderBy(desc(purchases.purchasedAt), desc(purchases.id))
    .all();
}

// 購入履歴の取得(アーキテクチャ設計書 4章 R11)
import type { Database } from "../db/client.js";

export interface PurchaseHistoryRow {
  id: number;
  purchasedAt: number;
  showName: string;
  ticketTypeName: string;
  quantity: number;
  totalPrice: number;
}

// ログイン中の購入者の購入を新しい順に返す。仮の実装
export function listPurchaseHistory(db: Database["db"], userId: number): PurchaseHistoryRow[] {
  void db;
  void userId;
  return [];
}

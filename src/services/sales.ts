// 販売画面の一覧の読込み(アーキテクチャ設計書 3章)。DB の接続は引数で受け取る
import type { Database } from "../db/client.js";

export interface SalesTicketType {
  id: number;
  name: string;
  price: number;
  remaining: number;
}

export interface SalesShow {
  id: number;
  name: string;
  ticketTypes: SalesTicketType[];
}

// 仮の実装(テストの確認用)。正しい署名で誤った値を返す
export function listShows(db: Database["db"]): SalesShow[] {
  void db;
  return [];
}

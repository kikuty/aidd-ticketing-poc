// 販売画面の一覧の読込み(アーキテクチャ設計書 3章)。DB の接続は引数で受け取る
import { asc, eq } from "drizzle-orm";
import type { Flash } from "../auth/session.js";
import type { Database } from "../db/client.js";
import { shows, ticketTypes } from "../db/schema.js";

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

// 公演ごとの券種・料金・残席を、公演と券種の表示順に返す(REQ-007)。
// 公演ごとに問い合わせを繰り返さないよう、結合した1回の問合せで読み込み、公演ごとにまとめる
export function listShows(db: Database["db"]): SalesShow[] {
  const rows = db
    .select({
      showId: shows.id,
      showName: shows.name,
      id: ticketTypes.id,
      name: ticketTypes.name,
      price: ticketTypes.price,
      remaining: ticketTypes.remaining,
    })
    .from(ticketTypes)
    .innerJoin(shows, eq(ticketTypes.showId, shows.id))
    .orderBy(asc(shows.displayOrder), asc(ticketTypes.displayOrder))
    .all();

  const result: SalesShow[] = [];
  for (const { showId, showName, ...ticketType } of rows) {
    let show = result.at(-1);
    if (show?.id !== showId) {
      show = { id: showId, name: showName, ticketTypes: [] };
      result.push(show);
    }
    show.ticketTypes.push(ticketType);
  }
  return result;
}

export type ConfirmResult = { ok: true; purchaseToken: string } | { ok: false; flash: Flash };

// 仮の実装(テストの確認用)。正しい署名で誤った値を返す
export function createPendingPurchase(
  db: Database["db"],
  input: { sessionIdHash: string; userId: number; selection: string; quantity: string; now: number },
): ConfirmResult {
  void [db, input];
  return { ok: false, flash: { id: "M04", value: null } };
}

// 仮の実装(テストの確認用)。正しい署名で誤った値を返す
export function findPendingPurchase(
  db: Database["db"],
  sessionIdHash: string,
  purchaseToken: string,
): { ticketTypeId: number; quantity: number } | undefined {
  void [db, sessionIdHash, purchaseToken];
  return { ticketTypeId: 0, quantity: 0 };
}

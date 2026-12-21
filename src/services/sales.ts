// 販売画面の一覧の読込みと、選択の保存(アーキテクチャ設計書 3章、4章)。DB の接続は引数で受け取る
import { randomBytes } from "node:crypto";
import { and, asc, eq, sql } from "drizzle-orm";
import type { Flash } from "../auth/session.js";
import type { Database } from "../db/client.js";
import { pendingPurchases, purchases, shows, ticketTypes } from "../db/schema.js";
import { checkPurchasable, parseQuantity, parseSelection } from "../domain/purchase.js";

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

// 販売画面の選択を検証し、購入できる場合は購入トークンとともに保存する(4章 R6、REQ-009、010、022)。
// 検証の順は、入力の形式(M03・M04)→ 券種が公演に属すること(M04)→ 残席(M05)→ 同じ公演の購入上限(M06)
export function createPendingPurchase(
  db: Database["db"],
  input: { sessionIdHash: string; userId: number; selection: string; quantity: string; now: number },
): ConfirmResult {
  const selection = parseSelection(input.selection);
  const quantity = parseQuantity(input.quantity);
  // 形式の誤りを、未選択より優先して示す
  if (!selection.ok || !quantity.ok) {
    const errors = [selection, quantity].flatMap((r) => (r.ok ? [] : [r.error]));
    return { ok: false, flash: { id: errors.includes("M04") ? "M04" : "M03", value: null } };
  }
  const { performanceId, ticketTypeId } = selection.value;

  const ticketType = db
    .select({ remaining: ticketTypes.remaining })
    .from(ticketTypes)
    .where(and(eq(ticketTypes.id, ticketTypeId), eq(ticketTypes.showId, performanceId)))
    .get();
  if (!ticketType) return { ok: false, flash: { id: "M04", value: null } };

  // 同じ公演での、この購入者の購入枚数の累計
  const purchased =
    db
      .select({ total: sql<number>`coalesce(sum(${purchases.quantity}), 0)` })
      .from(purchases)
      .innerJoin(ticketTypes, eq(purchases.ticketTypeId, ticketTypes.id))
      .where(and(eq(purchases.userId, input.userId), eq(ticketTypes.showId, performanceId)))
      .get()?.total ?? 0;

  const check = checkPurchasable({ remaining: ticketType.remaining, purchased, quantity: quantity.value });
  if (!check.ok) {
    const value = check.error === "M05" ? check.remaining : check.purchased;
    return { ok: false, flash: { id: check.error, value } };
  }

  // 購入トークンは 128 ビットの乱数の16進数とする(データモデル 3.6)
  const purchaseToken = randomBytes(16).toString("hex");
  db.insert(pendingPurchases)
    .values({ purchaseToken, sessionIdHash: input.sessionIdHash, ticketTypeId, quantity: quantity.value, createdAt: input.now })
    .run();
  return { ok: true, purchaseToken };
}

export interface PendingPurchase {
  purchaseToken: string;
  showName: string;
  ticketTypeName: string;
  unitPrice: number;
  quantity: number;
}

// 当該セッションの選択として保存された購入トークンを探す。他のセッションのものは見つからない扱いとする(REQ-026)。
// 仮の実装(テストの確認用):公演・券種の名前と単価は誤った値を返す
export function findPendingPurchase(db: Database["db"], sessionIdHash: string, purchaseToken: string): PendingPurchase | undefined {
  const row = db
    .select({ quantity: pendingPurchases.quantity })
    .from(pendingPurchases)
    .where(and(eq(pendingPurchases.purchaseToken, purchaseToken), eq(pendingPurchases.sessionIdHash, sessionIdHash)))
    .get();
  return row && { purchaseToken, showName: "", ticketTypeName: "", unitPrice: 0, quantity: row.quantity };
}

// 仮の実装(テストの確認用)。何も破棄しない
export function cancelPendingPurchase(db: Database["db"], sessionIdHash: string, purchaseToken: string): void {
  void [db, sessionIdHash, purchaseToken];
}

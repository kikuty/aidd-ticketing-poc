// 販売画面の一覧の読込みと、選択の保存(アーキテクチャ設計書 3章、4章)。DB の接続は引数で受け取る
import { randomBytes } from "node:crypto";
import { and, asc, eq, gte, sql } from "drizzle-orm";
import type { Flash } from "../auth/session.js";
import type { Database } from "../db/client.js";
import { pendingPurchases, purchases, sessions, shows, ticketTypes } from "../db/schema.js";
import { calcTotal, checkPurchasable, isPurchaseToken, parseQuantity, parseSelection } from "../domain/purchase.js";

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

// 同じ公演での、この購入者の購入枚数の累計(REQ-010)
function purchasedInShow(db: Pick<Database["db"], "select">, userId: number, showId: number): number {
  return (
    db
      .select({ total: sql<number>`coalesce(sum(${purchases.quantity}), 0)` })
      .from(purchases)
      .innerJoin(ticketTypes, eq(purchases.ticketTypeId, ticketTypes.id))
      .where(and(eq(purchases.userId, userId), eq(ticketTypes.showId, showId)))
      .get()?.total ?? 0
  );
}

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

  const purchased = purchasedInShow(db, input.userId, performanceId);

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

// 当該セッションの選択として保存された購入トークンを探し、確認画面に表示する内容を返す。
// 他のセッションのものは見つからない扱いとする(REQ-026)
export function findPendingPurchase(db: Database["db"], sessionIdHash: string, purchaseToken: string): PendingPurchase | undefined {
  if (!isPurchaseToken(purchaseToken)) return undefined;
  return db
    .select({
      purchaseToken: pendingPurchases.purchaseToken,
      showName: shows.name,
      ticketTypeName: ticketTypes.name,
      unitPrice: ticketTypes.price,
      quantity: pendingPurchases.quantity,
    })
    .from(pendingPurchases)
    .innerJoin(ticketTypes, eq(pendingPurchases.ticketTypeId, ticketTypes.id))
    .innerJoin(shows, eq(ticketTypes.showId, shows.id))
    .where(and(eq(pendingPurchases.purchaseToken, purchaseToken), eq(pendingPurchases.sessionIdHash, sessionIdHash)))
    .get();
}

// 当該セッションの選択を破棄する(REQ-012)。他のセッションの選択は破棄しない(REQ-026)
export function cancelPendingPurchase(db: Database["db"], sessionIdHash: string, purchaseToken: string): void {
  if (!isPurchaseToken(purchaseToken)) return;
  db.delete(pendingPurchases)
    .where(and(eq(pendingPurchases.purchaseToken, purchaseToken), eq(pendingPurchases.sessionIdHash, sessionIdHash)))
    .run();
}

export type CommitResult = { ok: true } | { ok: false; flash: Flash };

export interface CommitHooks {
  // 残席・購入済みの枚数を読み取った後、書き込む前に呼ぶ。同時実行のテストで、他の接続からの確定を割り込ませるために使う
  afterRead?: () => void;
}

// 購入を確定する(アーキテクチャ設計書 5章、ADR-0004)。確定した場合と、完了の記録と一致する(確定済みの)場合は ok とし、
// 購入トークンが当該セッションの選択にも完了の記録にもない場合は M09、残席不足は M05、購入上限の超過は M06 を返す
export function commitPurchase(
  db: Database["db"],
  input: { sessionIdHash: string; userId: number; purchaseToken: string; now: number },
  hooks: CommitHooks = {},
): CommitResult {
  const invalid: CommitResult = { ok: false, flash: { id: "M09", value: null } };
  const { sessionIdHash, purchaseToken } = input;
  if (!isPurchaseToken(purchaseToken)) return invalid;

  // 読み取りから書き込みまでを1つのトランザクションとし、開始時に書き込みのロックを取る(BEGIN IMMEDIATE)
  return db.transaction(
    (tx): CommitResult => {
      // 「購入を確定する」の連打や、完了後の再送は、確定せずに完了とする(REQ-016)
      const session = tx.select({ completedToken: sessions.completedToken }).from(sessions).where(eq(sessions.idHash, sessionIdHash)).get();
      if (session?.completedToken === purchaseToken) return { ok: true };

      // 1. 当該セッションの選択として保存された購入トークンであることを確かめ、券種・枚数・単価を取り出す(REQ-026)
      const pending = tx
        .select({
          ticketTypeId: pendingPurchases.ticketTypeId,
          quantity: pendingPurchases.quantity,
          showId: ticketTypes.showId,
          unitPrice: ticketTypes.price,
          remaining: ticketTypes.remaining,
        })
        .from(pendingPurchases)
        .innerJoin(ticketTypes, eq(pendingPurchases.ticketTypeId, ticketTypes.id))
        .where(and(eq(pendingPurchases.purchaseToken, purchaseToken), eq(pendingPurchases.sessionIdHash, sessionIdHash)))
        .get();
      if (!pending) return invalid;

      const discard = () => tx.delete(pendingPurchases).where(eq(pendingPurchases.purchaseToken, purchaseToken)).run();

      // 2. 確認画面の表示後に変わり得る残席と購入済みの枚数で、購入できるかを確かめ直す(REQ-014、015)。
      // できない場合は、選択を破棄してメッセージを返す
      const purchased = purchasedInShow(tx, input.userId, pending.showId);
      hooks.afterRead?.();
      const check = checkPurchasable({ remaining: pending.remaining, purchased, quantity: pending.quantity });
      if (!check.ok) {
        discard();
        return { ok: false, flash: { id: check.error, value: check.error === "M05" ? check.remaining : check.purchased } };
      }

      // 3. 残席が購入枚数以上である場合に限り、残席を減らす(条件付きの UPDATE)。上記の確認と同じトランザクションのため
      // 通常は必ず更新されるが、更新されない場合は例外としてトランザクション全体を取り消す
      const updated = tx
        .update(ticketTypes)
        .set({ remaining: sql`${ticketTypes.remaining} - ${pending.quantity}` })
        .where(and(eq(ticketTypes.id, pending.ticketTypeId), gte(ticketTypes.remaining, pending.quantity)))
        .run();
      if (updated.changes !== 1) throw new Error("残席の更新に失敗しました");
      // 4. 購入を記録する。購入トークンの一意制約により、同じ購入を二重に記録しない(REQ-016)
      tx.insert(purchases)
        .values({
          userId: input.userId,
          ticketTypeId: pending.ticketTypeId,
          quantity: pending.quantity,
          unitPrice: pending.unitPrice,
          totalPrice: calcTotal(pending.unitPrice, pending.quantity),
          purchasedAt: input.now,
          purchaseToken,
        })
        .run();
      // 5. 選択を破棄し、セッションに完了の記録を保存する
      discard();
      tx.update(sessions).set({ completedToken: purchaseToken }).where(eq(sessions.idHash, sessionIdHash)).run();
      return { ok: true };
    },
    { behavior: "immediate" },
  );
}

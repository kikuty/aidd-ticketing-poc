// 購入に関する業務ルール(アーキテクチャ設計書 4章、7.2)。副作用を持たない

export const MAX_TICKETS_PER_PERFORMANCE = 4;

// 入力の検証の結果。error はメッセージ ID(M03:未選択、M04:不正な入力)
export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: "M03" | "M04" };

export type Selection = { performanceId: number; ticketTypeId: number };

export type PurchasableResult =
  | { ok: true }
  | { ok: false; error: "M05"; remaining: number }
  | { ok: false; error: "M06"; purchased: number };

const DIGITS = /^[0-9]+$/;
const SELECTION = /^([0-9]+)-([0-9]+)$/;

// 合計金額(単価×枚数)。REQ-011
export function calcTotal(unitPrice: number, quantity: number): number {
  return unitPrice * quantity;
}

// 枚数を検証する。半角数字だけからなる文字列を整数に変換し、1〜4に限る。REQ-009、REQ-022
export function parseQuantity(raw: string | undefined): ParseResult<number> {
  if (raw === undefined || raw === "") {
    return { ok: false, error: "M03" };
  }
  if (!DIGITS.test(raw)) {
    return { ok: false, error: "M04" };
  }
  const quantity = Number(raw);
  if (quantity < 1 || quantity > MAX_TICKETS_PER_PERFORMANCE) {
    return { ok: false, error: "M04" };
  }
  return { ok: true, value: quantity };
}

// 選択(「公演 ID-券種 ID」)の形式を検証する。券種が公演に属するかは DB で確かめる。REQ-022
export function parseSelection(raw: string | undefined): ParseResult<Selection> {
  if (raw === undefined || raw === "") {
    return { ok: false, error: "M03" };
  }
  const match = SELECTION.exec(raw);
  if (match === null) {
    return { ok: false, error: "M04" };
  }
  const performanceId = Number(match[1]);
  const ticketTypeId = Number(match[2]);
  // 桁あふれした ID は、整数として正確に表せず入力と異なる値になるため受け付けない
  if (!Number.isSafeInteger(performanceId) || !Number.isSafeInteger(ticketTypeId)) {
    return { ok: false, error: "M04" };
  }
  return { ok: true, value: { performanceId, ticketTypeId } };
}

// 購入の可否を判定する。残席不足(M05)を同一公演の購入上限の超過(M06)より優先する。REQ-008、REQ-010
export function checkPurchasable(input: {
  remaining: number;
  purchased: number;
  quantity: number;
}): PurchasableResult {
  const { remaining, purchased, quantity } = input;
  if (quantity > remaining) {
    return { ok: false, error: "M05", remaining };
  }
  if (purchased + quantity > MAX_TICKETS_PER_PERFORMANCE) {
    return { ok: false, error: "M06", purchased };
  }
  return { ok: true };
}

const PURCHASE_TOKEN = /^[0-9a-f]{32}$/;

// 購入トークンの形式(128ビットの乱数の16進数。データモデル 3.6)を確かめる。外部から受け取る値をシステムの境界で検証する
export function isPurchaseToken(value: string): boolean {
  return PURCHASE_TOKEN.test(value);
}

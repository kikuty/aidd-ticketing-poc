import { describe, expect, it } from "vitest";
import {
  calcTotal,
  checkPurchasable,
  isPurchaseToken,
  parseQuantity,
  parseSelection,
} from "../../../src/domain/purchase.js";

describe("合計金額", () => {
  it("TC-006 REQ-011-1、2 単価×枚数", () => {
    expect(calcTotal(25000, 4)).toBe(100000);
    expect(calcTotal(0, 2)).toBe(0);
  });

  // 企画書 2.1 No.4:要件定義書 7.1 の全券種を代表データとし、要件から求めた期待値と照合する
  it.each([
    ["公演A S席", 25000, 1, 25000],
    ["公演A S席", 25000, 4, 100000],
    ["公演A A席", 6000, 1, 6000],
    ["公演A A席", 6000, 4, 24000],
    ["公演B S席", 8000, 1, 8000],
    ["公演B S席", 8000, 4, 32000],
    ["公演B A席", 5500, 1, 5500],
    ["公演B A席", 5500, 4, 22000],
    ["公演B 学生", 3000, 1, 3000],
    ["公演B 学生", 3000, 4, 12000],
    ["公演C 一般", 4000, 1, 4000],
    ["公演C 一般", 4000, 4, 16000],
    ["公演C 招待", 0, 1, 0],
    ["公演C 招待", 0, 4, 0],
  ])("REQ-011-2 代表データ %s %i円×%i枚=%i円", (_name, unitPrice, quantity, expected) => {
    expect(calcTotal(unitPrice, quantity)).toBe(expected);
  });
});

describe("枚数の検証", () => {
  it("TC-007 REQ-009-1 枚数 \"1\"、\"4\" は有効", () => {
    expect(parseQuantity("1")).toEqual({ ok: true, value: 1 });
    expect(parseQuantity("4")).toEqual({ ok: true, value: 4 });
  });

  it("TC-008 REQ-022-1 枚数 \"0\"、\"5\"、\"-1\" は無効(M04)", () => {
    for (const raw of ["0", "5", "-1"]) {
      expect(parseQuantity(raw)).toEqual({ ok: false, error: "M04" });
    }
  });

  it("TC-009 REQ-022-1 数字以外・小数・空白・全角・桁あふれは無効(M04)", () => {
    for (const raw of ["abc", "1.5", " 1", "１", "99999999999999999999"]) {
      expect(parseQuantity(raw)).toEqual({ ok: false, error: "M04" });
    }
  });

  it("TC-010 REQ-022-1 枚数が未指定又は空は未選択(M03)", () => {
    expect(parseQuantity(undefined)).toEqual({ ok: false, error: "M03" });
    expect(parseQuantity("")).toEqual({ ok: false, error: "M03" });
  });

  it("REQ-022-1 先頭に0の付いた \"01\" は有効(1枚)", () => {
    expect(parseQuantity("01")).toEqual({ ok: true, value: 1 });
  });
});

describe("選択(公演 ID-券種 ID)の検証", () => {
  it("TC-011 REQ-022-2 選択 \"1-2\" は有効", () => {
    expect(parseSelection("1-2")).toEqual({ ok: true, value: { performanceId: 1, ticketTypeId: 2 } });
  });

  it("TC-012 REQ-022-2 形式に合わない選択は無効(M04)", () => {
    for (const raw of ["1", "a-b", "1-", "-1", "1-2-3"]) {
      expect(parseSelection(raw)).toEqual({ ok: false, error: "M04" });
    }
  });

  it("TC-013 REQ-022-2 選択が未指定又は空は未選択(M03)", () => {
    expect(parseSelection(undefined)).toEqual({ ok: false, error: "M03" });
    expect(parseSelection("")).toEqual({ ok: false, error: "M03" });
  });

  // TC 一覧への追加(/code-review の指摘):整数として正確に表せない ID は、入力と異なる ID になるため受け付けない
  it("REQ-022-2 桁あふれした ID を含む選択は無効(M04)", () => {
    for (const raw of ["9007199254740993-1", "1-99999999999999999999"]) {
      expect(parseSelection(raw)).toEqual({ ok: false, error: "M04" });
    }
  });
});

describe("購入の可否", () => {
  it("TC-014 REQ-010-1、2 残席3・枚数3は可、残席3・枚数4は残席不足", () => {
    expect(checkPurchasable({ remaining: 3, purchased: 0, quantity: 3 })).toEqual({ ok: true });
    expect(checkPurchasable({ remaining: 3, purchased: 0, quantity: 4 })).toEqual({
      ok: false,
      error: "M05",
      remaining: 3,
    });
  });

  it("TC-015 REQ-008-2 残席0・枚数1は残席不足", () => {
    expect(checkPurchasable({ remaining: 0, purchased: 0, quantity: 1 })).toEqual({
      ok: false,
      error: "M05",
      remaining: 0,
    });
  });

  it("TC-016 REQ-010-3、4 同一公演の購入済み枚数との合計が4枚を超えると上限超過", () => {
    expect(checkPurchasable({ remaining: 10, purchased: 3, quantity: 1 })).toEqual({ ok: true });
    expect(checkPurchasable({ remaining: 10, purchased: 3, quantity: 2 })).toEqual({
      ok: false,
      error: "M06",
      purchased: 3,
    });
    expect(checkPurchasable({ remaining: 10, purchased: 0, quantity: 4 })).toEqual({ ok: true });
    expect(checkPurchasable({ remaining: 10, purchased: 4, quantity: 1 })).toEqual({
      ok: false,
      error: "M06",
      purchased: 4,
    });
  });

  it("TC-017 REQ-010 残席不足と上限超過の両方に当たる場合は残席不足を優先する", () => {
    expect(checkPurchasable({ remaining: 1, purchased: 3, quantity: 2 })).toEqual({
      ok: false,
      error: "M05",
      remaining: 1,
    });
  });
});

describe("購入トークンの形式", () => {
  it("REQ-022 128ビットの乱数の16進数(小文字32文字)だけを購入トークンとして受け付ける(データモデル 3.6)", () => {
    expect(isPurchaseToken("0123456789abcdef0123456789abcdef")).toBe(true);
    for (const value of ["", "no-such-token", "0123456789ABCDEF0123456789ABCDEF", "0".repeat(31), "0".repeat(33), `${"0".repeat(31)}g`]) {
      expect(isPurchaseToken(value)).toBe(false);
    }
  });
});

// ミューテーションテストで検出できなかった変異への対応(Issue #25)
describe("選択の ID の桁数", () => {
  it("REQ-022-2 2桁以上の ID を含む選択 \"12-34\" は有効", () => {
    expect(parseSelection("12-34")).toEqual({ ok: true, value: { performanceId: 12, ticketTypeId: 34 } });
  });
});

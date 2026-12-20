import { describe, expect, it } from "vitest";
import { formatPurchasedAt, formatYen } from "../../../src/domain/format.js";

describe("金額の表示", () => {
  it("TC-001 REQ-021-1 金額 0 は「0円」", () => {
    expect(formatYen(0)).toBe("0円");
  });

  it("TC-002 REQ-021-1 金額 999 は「999円」、1000 は「1,000円」", () => {
    expect(formatYen(999)).toBe("999円");
    expect(formatYen(1000)).toBe("1,000円");
  });

  it("TC-003 REQ-021-1 金額 100000 は「100,000円」", () => {
    expect(formatYen(100000)).toBe("100,000円");
  });
});

describe("購入日時の表示", () => {
  it("TC-004 日本時間で表示し、秒は切り捨てる", () => {
    expect(formatPurchasedAt(new Date("2026-12-20T05:35:59Z"))).toBe("2026年12月20日 14:35");
  });

  it("TC-005 日本時間で年が変わる", () => {
    expect(formatPurchasedAt(new Date("2026-12-31T15:00:00Z"))).toBe("2027年1月1日 00:00");
  });
});

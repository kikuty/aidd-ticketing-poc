// 金額・日時の表示形式(アーキテクチャ設計書 7.1)

const yenFormatter = new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 0 });

// 金額を「100,000円」の形式で表示する(REQ-021)
export function formatYen(amount: number): string {
  return `${yenFormatter.format(amount)}円`;
}

const dateTimeFormatter = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// 購入日時を日本時間で「2026年12月20日 14:35」の形式で表示する。秒は表示しない
export function formatPurchasedAt(date: Date): string {
  const parts = Object.fromEntries(
    dateTimeFormatter.formatToParts(date).map((part) => [part.type, part.value]),
  );
  return `${parts.year}年${parts.month}月${parts.day}日 ${parts.hour}:${parts.minute}`;
}

// 初期データ(要件定義書7章の転記。正本は要件定義書7章)。初期化コマンドとテストから参照する
// 識別子は固定値とする(データモデル 3章)。パスワードは公開を前提としたデモ用の値である(AGENTS.md)
export interface SeedData {
  shows: { id: number; name: string; displayOrder: number }[];
  ticketTypes: { id: number; showId: number; name: string; price: number; remaining: number; displayOrder: number }[];
  users: { id: number; loginId: string; password: string }[];
}

export const SEED: SeedData = {
  shows: [
    { id: 1, name: "公演A", displayOrder: 1 },
    { id: 2, name: "公演B", displayOrder: 2 },
    { id: 3, name: "公演C", displayOrder: 3 },
  ],
  ticketTypes: [
    { id: 1, showId: 1, name: "S席", price: 25000, remaining: 10, displayOrder: 1 },
    { id: 2, showId: 1, name: "A席", price: 6000, remaining: 20, displayOrder: 2 },
    { id: 3, showId: 2, name: "S席", price: 8000, remaining: 0, displayOrder: 1 },
    { id: 4, showId: 2, name: "A席", price: 5500, remaining: 3, displayOrder: 2 },
    { id: 5, showId: 2, name: "学生", price: 3000, remaining: 1, displayOrder: 3 },
    { id: 6, showId: 3, name: "一般", price: 4000, remaining: 50, displayOrder: 1 },
    { id: 7, showId: 3, name: "招待", price: 0, remaining: 5, displayOrder: 2 },
  ],
  users: [
    { id: 1, loginId: "user1", password: "demo-pass-1" },
    { id: 2, loginId: "user2", password: "demo-pass-2" },
    { id: 3, loginId: "user3", password: "demo-pass-3" },
  ],
};

// 仮の実装:型と構造は本実装と同じだが、残席を誤った値(すべて0)とする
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
    { id: 1, showId: 1, name: "S席", price: 25000, remaining: 0, displayOrder: 1 },
    { id: 2, showId: 1, name: "A席", price: 6000, remaining: 0, displayOrder: 2 },
    { id: 3, showId: 2, name: "S席", price: 8000, remaining: 0, displayOrder: 1 },
    { id: 4, showId: 2, name: "A席", price: 5500, remaining: 0, displayOrder: 2 },
    { id: 5, showId: 2, name: "学生", price: 3000, remaining: 0, displayOrder: 3 },
    { id: 6, showId: 3, name: "一般", price: 4000, remaining: 0, displayOrder: 1 },
    { id: 7, showId: 3, name: "招待", price: 0, remaining: 0, displayOrder: 2 },
  ],
  users: [
    { id: 1, loginId: "user1", password: "demo-pass-1" },
    { id: 2, loginId: "user2", password: "demo-pass-2" },
    { id: 3, loginId: "user3", password: "demo-pass-3" },
  ],
};

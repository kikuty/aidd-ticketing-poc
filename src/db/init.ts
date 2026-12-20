// 仮の実装:既存の行を削除せず、重複は無視して登録し、パスワードを平文のまま保存する(いずれも誤り)
import type { Database } from "./client.js";
import { SEED, type SeedData } from "./seed-data.js";
import { shows, ticketTypes, users } from "./schema.js";

export interface InitializeOptions {
  seed?: SeedData;
  iterations?: number;
}

export function initializeDatabase(db: Database["db"], options: InitializeOptions = {}): void {
  const seed = options.seed ?? SEED;
  db.insert(shows).values(seed.shows).onConflictDoNothing().run();
  db.insert(ticketTypes).values(seed.ticketTypes).onConflictDoNothing().run();
  db.insert(users)
    .values(seed.users.map(({ id, loginId, password }) => ({ id, loginId, passwordHash: password })))
    .onConflictDoNothing()
    .run();
}

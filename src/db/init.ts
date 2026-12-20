// DB を初期データの状態に戻す(REQ-023、REQ-024、データモデル 4章)
// 1つのトランザクションで全行を削除して初期データを登録し、途中で失敗した場合は全体を元に戻す
import { DEFAULT_ITERATIONS, hashPassword } from "../auth/password.js";
import type { Database } from "./client.js";
import { SEED, type SeedData } from "./seed-data.js";
import { pendingPurchases, purchases, sessions, shows, ticketTypes, users } from "./schema.js";

export interface InitializeOptions {
  seed?: SeedData;
  iterations?: number; // テストでのみ小さくする(アーキテクチャ設計書 9章)
}

export function initializeDatabase(db: Database["db"], options: InitializeOptions = {}): void {
  const { seed = SEED, iterations = DEFAULT_ITERATIONS } = options;
  // ハッシュ化は時間がかかるため、トランザクションの前に行う。初期化のたびに新しいソルトで計算する
  const userRows = seed.users.map(({ id, loginId, password }) => ({
    id,
    loginId,
    passwordHash: hashPassword(password, iterations),
  }));

  db.transaction((tx) => {
    // 外部キーで参照する側の表から順に削除する
    tx.delete(pendingPurchases).run();
    tx.delete(sessions).run();
    tx.delete(purchases).run();
    tx.delete(ticketTypes).run();
    tx.delete(shows).run();
    tx.delete(users).run();

    tx.insert(shows).values(seed.shows).run();
    tx.insert(ticketTypes).values(seed.ticketTypes).run();
    tx.insert(users).values(userRows).run();
  });
}

// 販売画面(アーキテクチャ設計書 3章)。仮の実装(テストの確認用)
import type { SalesShow } from "../services/sales.js";
import { AppLayout, type LoginUser } from "./layout.js";

export function SalesPage({ user, shows }: { user: LoginUser; shows: SalesShow[] }) {
  void shows;
  return (
    <AppLayout title="販売" user={user}>
      <h1>チケットを選ぶ</h1>
      <p class="lead">公演と券種の選択は、今後の実装で追加します。</p>
    </AppLayout>
  );
}

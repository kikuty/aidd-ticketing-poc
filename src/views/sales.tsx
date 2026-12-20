// 販売画面の仮の画面(アーキテクチャ設計書 3章)。公演・券種の選択は Issue 5 以降で実装する
import { AppLayout, type LoginUser } from "./layout.js";

export function SalesPage({ user }: { user: LoginUser }) {
  return (
    <AppLayout title="販売" user={user}>
      <h1>チケットを選ぶ</h1>
      <p class="lead">公演と券種の選択は、今後の実装で追加します。</p>
    </AppLayout>
  );
}

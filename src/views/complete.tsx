// 完了画面(アーキテクチャ設計書 3章)。仮の実装
import { AppLayout, type LoginUser } from "./layout.js";

export function CompletePage({ user }: { user: LoginUser }) {
  return (
    <AppLayout title="購入の完了" user={user}>
      <h1>完了</h1>
    </AppLayout>
  );
}

// 確認画面(アーキテクチャ設計書 3章)。仮の実装(テストの確認用)
import { AppLayout, type LoginUser } from "./layout.js";

export function ConfirmPage({ user }: { user: LoginUser }) {
  return (
    <AppLayout title="確認" user={user}>
      <h1>確認</h1>
    </AppLayout>
  );
}

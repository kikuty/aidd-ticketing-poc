// 確認画面(アーキテクチャ設計書 3章)。仮の実装(テストの確認用)
import type { PendingPurchase } from "../services/sales.js";
import { AppLayout, type LoginUser } from "./layout.js";

export function ConfirmPage({ user, purchase }: { user: LoginUser; purchase: PendingPurchase }) {
  void purchase;
  return (
    <AppLayout title="購入内容の確認" user={user}>
      <h1>購入内容の確認</h1>
    </AppLayout>
  );
}

// 確認画面(アーキテクチャ設計書 3章)。仮の画面とし、購入の内容・合計金額と「購入を確定する」「戻る」のボタンは Issue 7 で実装する
import { AppLayout, type LoginUser } from "./layout.js";

export function ConfirmPage({ user }: { user: LoginUser }) {
  return (
    <AppLayout title="購入内容の確認" user={user}>
      <h1>購入内容の確認</h1>
    </AppLayout>
  );
}

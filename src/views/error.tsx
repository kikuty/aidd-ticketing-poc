// エラー画面(アーキテクチャ設計書 3章)。ログイン済みでのエラー画面とし、共通のヘッダーと販売画面へのリンクを表示する。
// 未ログインでのエラー画面(500 等)は、共通のエラー処理を実装する Issue 5 で追加する
import { AppLayout, type LoginUser } from "./layout.js";

export function ErrorPage({ message, user }: { message: string; user: LoginUser }) {
  return (
    <AppLayout title="エラー" user={user}>
      <div class="card center">
        <p class="kicker">エラー</p>
        <h1>{message}</h1>
        <a href="/sales" class="button">販売画面へ戻る</a>
      </div>
    </AppLayout>
  );
}

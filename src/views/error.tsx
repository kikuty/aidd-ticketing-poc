// エラー画面(アーキテクチャ設計書 3章)。ログイン済みなら共通のヘッダーと販売画面へのリンク、
// 未ログインならログイン画面へのリンクを表示する
import { AppLayout, Document, type LoginUser } from "./layout.js";

export function ErrorPage({ message, user }: { message: string; user?: LoginUser | undefined }) {
  const body = (
    <div class="card center">
      <p class="kicker">エラー</p>
      <h1>{message}</h1>
      <a href={user ? "/sales" : "/login"} class="button">
        {user ? "販売画面へ戻る" : "ログイン画面へ戻る"}
      </a>
    </div>
  );
  if (user) {
    return (
      <AppLayout title="エラー" user={user}>
        {body}
      </AppLayout>
    );
  }
  return (
    <Document title="エラー">
      <main class="content">{body}</main>
    </Document>
  );
}

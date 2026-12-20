// エラー画面(アーキテクチャ設計書 3章)。エラーの旨と、ログイン済みなら販売画面、未ログインならログイン画面へのリンクを表示する
export function ErrorPage({ message, loggedIn }: { message: string; loggedIn: boolean }) {
  return (
    <html lang="ja">
      <head>
        <meta charset="utf-8" />
        <title>エラー - チケット発券システム</title>
      </head>
      <body>
        <main>
          <h1>エラー</h1>
          <p role="alert">{message}</p>
          {loggedIn ? <a href="/sales">販売画面へ戻る</a> : <a href="/login">ログイン画面へ戻る</a>}
        </main>
      </body>
    </html>
  );
}

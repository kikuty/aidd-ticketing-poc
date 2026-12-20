// 販売画面の仮の画面(アーキテクチャ設計書 3章)。公演・券種の選択は Issue 5 以降で実装し、
// 共通のヘッダーと見た目は Issue 4 の後続の PR で画面案に合わせる
export function SalesPage({ userId, csrfToken }: { userId: string; csrfToken: string }) {
  return (
    <html lang="ja">
      <head>
        <meta charset="utf-8" />
        <title>販売 - チケット発券システム</title>
      </head>
      <body>
        <main>
          <h1>販売</h1>
          <p>ログイン中:{userId}</p>
          <form method="post" action="/logout">
            <input type="hidden" name="csrfToken" value={csrfToken} />
            <button type="submit">ログアウト</button>
          </form>
        </main>
      </body>
    </html>
  );
}

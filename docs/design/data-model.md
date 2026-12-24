# データモデル:チケット発券システム PoC

> **正本の移行(第1.1版)**:実装工程で、スキーマ定義([src/db/schema.ts](../../src/db/schema.ts))とマイグレーション([drizzle/](../../drizzle/))を作成した。以後は、それらをデータモデルの正本とする。本書の2章〜4章は「実装前の設計」として残し、以後は更新しない。実装では、SQLite が INTEGER の列に小数等を保存できるため、枚数・金額・残席の CHECK 制約に整数であることの確認(`typeof(列) = 'integer'`)を加えた。
>
> **テーブル定義書・ER 図(第1.2版)**:実装後のテーブル定義書と ER 図は、マイグレーションから生成した [db-schema.md](db-schema.md) を参照する。

| 項目 | 内容 |
|---|---|
| 版 | 第1.3版 |
| 作成日 | 2026年12月20日(第1.1版・第1.2版改訂:2026年12月20日、第1.3版改訂:2026年12月25日(関連文書の版の記載を削除)) |
| 参照基準 | デジタル庁「AI駆動開発実践ガイドブック」(DS-930)版1.0 |
| 関連文書 | [アーキテクチャ設計書](architecture.md)、[要件定義書](../requirements/requirements.md)、[ADR](adr/) |

## 1. 本書の位置付けと正本

DS-930 1.7.2(表19)が設計の主な成果物の例として挙げる、データモデルに当たる。DS-930 1.7.3 に従い、データ項目の名称、意味、データ型、単位、識別子及び項目間の関係を示す。

同一の情報の正本は一つとする(DS-930 1.7.3)。本書は、実装を始める前の設計の正本である。実装工程で Drizzle のスキーマ定義とマイグレーションを作成した後は、それらを正本とし、テーブル定義書と ER 図はそこから生成する(企画書5章)。その時点で、本書の2章〜4章は「実装前の設計」として残し、以後は更新しない旨を本書の冒頭に記載する。

## 2. ER 図

```mermaid
erDiagram
  users ||--o{ purchases : "購入する"
  users |o--o{ sessions : "ログインする"
  shows ||--|{ ticket_types : "券種を持つ"
  ticket_types ||--o{ purchases : "購入される"
  sessions ||--o{ pending_purchases : "選択中"
  ticket_types ||--o{ pending_purchases : "選択される"
```

図の内容を文章で示す。1人の購入者は0件以上の購入と0件以上のセッションを持つ。1つの公演は1つ以上の券種を持つ。1つの券種は0件以上の購入を持つ。セッションは、ログイン前は購入者を持たない(匿名)。1つのセッションは、確認画面に表示する選択(pending_purchases)を0件以上持つ。1つの券種は0件以上の選択を持つ。

## 3. テーブル定義

共通の規則は次のとおりとする。

- 識別子(id)は、SQLite の INTEGER PRIMARY KEY(自動採番)とする。初期データの id は固定値とする。
- 金額は、円を単位とする整数(INTEGER)とする。
- 日時は、UTC の UNIX 時間をミリ秒で表す整数(INTEGER)とする。表示時に日本時間へ変換する。
- 外部キーの制約を有効にする(PRAGMA foreign_keys = ON)。

### 3.1 users(購入者)

| 列 | 型 | 制約 | 意味 |
|---|---|---|---|
| id | INTEGER | PK | 購入者 ID |
| login_id | TEXT | NOT NULL、UNIQUE | ユーザーID(例:user1)。大文字・小文字を区別する |
| password_hash | TEXT | NOT NULL | パスワードのハッシュ値。形式は `pbkdf2_sha256$<反復回数>$<ソルト(Base64)>$<ハッシュ値(Base64)>`(ADR-0003) |

### 3.2 shows(公演)

| 列 | 型 | 制約 | 意味 |
|---|---|---|---|
| id | INTEGER | PK | 公演 ID |
| name | TEXT | NOT NULL、UNIQUE | 公演名(例:公演A) |
| display_order | INTEGER | NOT NULL、UNIQUE | 販売画面での表示順 |

### 3.3 ticket_types(券種)

| 列 | 型 | 制約 | 意味 |
|---|---|---|---|
| id | INTEGER | PK | 券種 ID |
| show_id | INTEGER | NOT NULL、FK → shows.id | 公演 ID |
| name | TEXT | NOT NULL | 券種名(例:S席) |
| price | INTEGER | NOT NULL、CHECK (price >= 0) | 料金(円) |
| remaining | INTEGER | NOT NULL、CHECK (remaining >= 0) | 残席(枚) |
| display_order | INTEGER | NOT NULL | 公演内での表示順 |

一意制約:(show_id, name)、(show_id, display_order)。

### 3.4 purchases(購入)

| 列 | 型 | 制約 | 意味 |
|---|---|---|---|
| id | INTEGER | PK | 購入 ID |
| user_id | INTEGER | NOT NULL、FK → users.id | 購入者 ID |
| ticket_type_id | INTEGER | NOT NULL、FK → ticket_types.id | 券種 ID。公演は券種から定まる |
| quantity | INTEGER | NOT NULL、CHECK (quantity BETWEEN 1 AND 4) | 枚数 |
| unit_price | INTEGER | NOT NULL、CHECK (unit_price >= 0) | 購入時点の料金(円) |
| total_price | INTEGER | NOT NULL、CHECK (total_price = unit_price * quantity) | 合計金額(円) |
| purchased_at | INTEGER | NOT NULL | 購入日時(UTC、ミリ秒) |
| purchase_token | TEXT | NOT NULL、UNIQUE | 購入トークン。同じ購入の二重の確定を防ぐ(ADR-0004) |

索引:(user_id, purchased_at)。購入履歴の表示と、同一公演の購入枚数の累計の計算に用いる。

料金は将来も変わらない前提であるが、購入時点の値を記録として残すため、unit_price と total_price を保存する。

### 3.5 sessions(セッション)

| 列 | 型 | 制約 | 意味 |
|---|---|---|---|
| id_hash | TEXT | PK | セッション ID の SHA-256 のハッシュ値(16進数)。セッション ID そのものは保存しない |
| user_id | INTEGER | NULL 可、FK → users.id | ログイン中の購入者 ID。NULL はログイン前(匿名) |
| csrf_token | TEXT | NOT NULL | CSRF トークン |
| created_at | INTEGER | NOT NULL | 作成日時(UTC、ミリ秒) |
| last_accessed_at | INTEGER | NOT NULL | 最終アクセス日時(UTC、ミリ秒)。5分の失効の判定に用いる |
| completed_token | TEXT | NULL 可 | 直近に確定した購入の購入トークン。完了画面の表示と二重送信の判定に用いる |
| flash_code | TEXT | NULL 可 | 次の販売画面で表示するメッセージの ID(例:M05) |
| flash_value | INTEGER | NULL 可 | メッセージに埋め込む数値(残席、購入済みの枚数) |

失効したセッションの行は、次にそのセッションでアクセスがあった時点で削除する。アクセスのないまま残った行は、初期化コマンドで削除する(PoC のため、定期的な削除は行わない)。

### 3.6 pending_purchases(確認中の選択)

販売画面で選び、確認画面に表示している選択を保存する。1つのセッションで複数の選択を保持できる(複数のタブで確認画面を開いた場合。アーキテクチャ設計書4章)。

| 列 | 型 | 制約 | 意味 |
|---|---|---|---|
| purchase_token | TEXT | PK | 購入トークン(128ビットの乱数の16進数)。確定時に purchases.purchase_token へ引き継ぐ |
| session_id_hash | TEXT | NOT NULL、FK → sessions.id_hash(ON DELETE CASCADE) | 選択したセッション |
| ticket_type_id | INTEGER | NOT NULL、FK → ticket_types.id | 選択した券種 ID |
| quantity | INTEGER | NOT NULL、CHECK (quantity BETWEEN 1 AND 4) | 選択した枚数 |
| created_at | INTEGER | NOT NULL | 作成日時(UTC、ミリ秒) |

行は、購入の確定、戻る、セッションの削除(ログアウト、失効)のいずれかで削除する。

## 4. 初期データと初期化

- 初期データの正本は、要件定義書7章とする。実装では、7章の内容をそのまま定数として定義し、初期化コマンドと単体テストの両方から参照する。
- 初期化コマンドは、1つのトランザクションで、pending_purchases、sessions、purchases、ticket_types、shows、users の全行を削除し、初期データを登録する(REQ-023、REQ-024)。途中で失敗した場合はロールバックし、初期化前の状態を残す。
- パスワードのハッシュ値は、初期化のたびに新しいソルトで計算する。

## 5. 主な問合せ

| 用途 | 内容 | 要求 |
|---|---|---|
| 販売画面 | shows と ticket_types を表示順で取得する(1回の問合せ) | REQ-007 |
| 同一公演の購入枚数の累計 | purchases と ticket_types を結合し、user_id と show_id で quantity を合計する | REQ-010、014 |
| 残席の減算 | `UPDATE ticket_types SET remaining = remaining - ? WHERE id = ? AND remaining >= ?`。更新件数が1でなければ残席不足とする | REQ-013〜015 |
| 購入履歴 | purchases、ticket_types、shows を結合し、user_id で絞り込み、purchased_at と id の降順で取得する(1回の問合せ) | REQ-019、020 |

いずれも、行ごとに問合せを繰り返さない(N+1 問題を避ける)。

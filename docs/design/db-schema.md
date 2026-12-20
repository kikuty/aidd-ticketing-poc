# テーブル定義書・ER 図

> 本書は自動生成した文書であり、手で編集しない。スキーマ定義(src/db/schema.ts)を変更し、マイグレーションを生成した後に、`npm run db:docs` で再生成する。列の意味は src/db/docs-descriptions.ts に記載する。本書が最新のマイグレーションと一致することは、単体テストで確認する。

生成元:drizzle/meta/0000_snapshot.json(マイグレーション 0000_init)

## 1. ER 図

```mermaid
erDiagram
  users {
    integer id PK
    text login_id UK
    text password_hash
  }
  shows {
    integer id PK
    text name UK
    integer display_order UK
  }
  ticket_types {
    integer id PK
    integer show_id FK
    text name
    integer price
    integer remaining
    integer display_order
  }
  purchases {
    integer id PK
    integer user_id FK
    integer ticket_type_id FK
    integer quantity
    integer unit_price
    integer total_price
    integer purchased_at
    text purchase_token UK
  }
  sessions {
    text id_hash PK
    integer user_id FK
    text csrf_token
    integer created_at
    integer last_accessed_at
    text completed_token
    text flash_code
    integer flash_value
  }
  pending_purchases {
    text purchase_token PK
    text session_id_hash FK
    integer ticket_type_id FK
    integer quantity
    integer created_at
  }
  shows ||--o{ ticket_types : "show_id"
  users ||--o{ purchases : "user_id"
  ticket_types ||--o{ purchases : "ticket_type_id"
  users |o--o{ sessions : "user_id"
  sessions ||--o{ pending_purchases : "session_id_hash"
  ticket_types ||--o{ pending_purchases : "ticket_type_id"
```

`||--o{` は、子の表の外部キーが NOT NULL の関係(子は必ず親を1つ持つ)を表す。`|o--o{` は、外部キーが NULL 可の関係(子は親を持たなくてもよい)を表す。親から見た子の件数は、外部キーからは定まらないため、いずれも0件以上として表す。関係の名前は外部キーの列名とする。

## 2. テーブル定義

型・NULL・キーはマイグレーションの定義のとおりである。PK は主キー、UK は一意制約、FK は外部キーを表す。

### 2.1 users(購入者)

| 列 | 型 | NULL | キー | 意味 |
|---|---|---|---|---|
| id | INTEGER | NOT NULL | PK | 購入者 ID |
| login_id | TEXT | NOT NULL | UK | ユーザーID(例:user1)。大文字・小文字を区別する |
| password_hash | TEXT | NOT NULL |  | パスワードのハッシュ値。形式は pbkdf2_sha256$&lt;反復回数>$&lt;ソルト(Base64)>$&lt;ハッシュ値(Base64)>(ADR-0003) |

| 制約・索引 | 種類 | 内容 |
|---|---|---|
| users_login_id_unique | UNIQUE | (login_id) |

### 2.2 shows(公演)

| 列 | 型 | NULL | キー | 意味 |
|---|---|---|---|---|
| id | INTEGER | NOT NULL | PK | 公演 ID |
| name | TEXT | NOT NULL | UK | 公演名(例:公演A) |
| display_order | INTEGER | NOT NULL | UK | 販売画面での表示順 |

| 制約・索引 | 種類 | 内容 |
|---|---|---|
| shows_name_unique | UNIQUE | (name) |
| shows_display_order_unique | UNIQUE | (display_order) |

### 2.3 ticket_types(券種)

| 列 | 型 | NULL | キー | 意味 |
|---|---|---|---|---|
| id | INTEGER | NOT NULL | PK | 券種 ID |
| show_id | INTEGER | NOT NULL | FK → shows.id | 公演 ID |
| name | TEXT | NOT NULL |  | 券種名(例:S席) |
| price | INTEGER | NOT NULL |  | 料金(円) |
| remaining | INTEGER | NOT NULL |  | 残席(枚) |
| display_order | INTEGER | NOT NULL |  | 公演内での表示順 |

| 制約・索引 | 種類 | 内容 |
|---|---|---|
| ticket_types_show_name_unique | UNIQUE | (show_id, name) |
| ticket_types_show_display_order_unique | UNIQUE | (show_id, display_order) |
| ticket_types_price_check | CHECK | typeof(price) = 'integer' AND price >= 0 |
| ticket_types_remaining_check | CHECK | typeof(remaining) = 'integer' AND remaining >= 0 |

### 2.4 purchases(購入)

| 列 | 型 | NULL | キー | 意味 |
|---|---|---|---|---|
| id | INTEGER | NOT NULL | PK | 購入 ID |
| user_id | INTEGER | NOT NULL | FK → users.id | 購入者 ID |
| ticket_type_id | INTEGER | NOT NULL | FK → ticket_types.id | 券種 ID。公演は券種から定まる |
| quantity | INTEGER | NOT NULL |  | 枚数 |
| unit_price | INTEGER | NOT NULL |  | 購入時点の料金(円) |
| total_price | INTEGER | NOT NULL |  | 合計金額(円) |
| purchased_at | INTEGER | NOT NULL |  | 購入日時(UTC、ミリ秒) |
| purchase_token | TEXT | NOT NULL | UK | 購入トークン。同じ購入の二重の確定を防ぐ(ADR-0004) |

| 制約・索引 | 種類 | 内容 |
|---|---|---|
| purchases_purchase_token_unique | UNIQUE | (purchase_token) |
| purchases_user_purchased_at_idx | INDEX | (user_id, purchased_at) |
| purchases_quantity_check | CHECK | typeof(quantity) = 'integer' AND quantity BETWEEN 1 AND 4 |
| purchases_unit_price_check | CHECK | typeof(unit_price) = 'integer' AND unit_price >= 0 |
| purchases_total_price_check | CHECK | typeof(total_price) = 'integer' AND total_price = unit_price * quantity |

### 2.5 sessions(セッション)

| 列 | 型 | NULL | キー | 意味 |
|---|---|---|---|---|
| id_hash | TEXT | NOT NULL | PK | セッション ID の SHA-256 のハッシュ値(16進数)。セッション ID そのものは保存しない |
| user_id | INTEGER | NULL 可 | FK → users.id | ログイン中の購入者 ID。NULL はログイン前(匿名) |
| csrf_token | TEXT | NOT NULL |  | CSRF トークン |
| created_at | INTEGER | NOT NULL |  | 作成日時(UTC、ミリ秒) |
| last_accessed_at | INTEGER | NOT NULL |  | 最終アクセス日時(UTC、ミリ秒)。5分の失効の判定に用いる |
| completed_token | TEXT | NULL 可 |  | 直近に確定した購入の購入トークン。完了画面の表示と二重送信の判定に用いる |
| flash_code | TEXT | NULL 可 |  | 次の販売画面で表示するメッセージの ID(例:M05) |
| flash_value | INTEGER | NULL 可 |  | メッセージに埋め込む数値(残席、購入済みの枚数) |

制約・索引:主キー・外部キーのほかはなし。

### 2.6 pending_purchases(確認中の選択)

| 列 | 型 | NULL | キー | 意味 |
|---|---|---|---|---|
| purchase_token | TEXT | NOT NULL | PK | 購入トークン(128ビットの乱数の16進数)。確定時に purchases.purchase_token へ引き継ぐ |
| session_id_hash | TEXT | NOT NULL | FK → sessions.id_hash(ON DELETE CASCADE) | 選択したセッション |
| ticket_type_id | INTEGER | NOT NULL | FK → ticket_types.id | 選択した券種 ID |
| quantity | INTEGER | NOT NULL |  | 選択した枚数 |
| created_at | INTEGER | NOT NULL |  | 作成日時(UTC、ミリ秒) |

| 制約・索引 | 種類 | 内容 |
|---|---|---|
| pending_purchases_quantity_check | CHECK | typeof(quantity) = 'integer' AND quantity BETWEEN 1 AND 4 |

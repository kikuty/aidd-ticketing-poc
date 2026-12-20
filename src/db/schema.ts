// DB のスキーマ定義(データモデル 3章)。実装後は、本ファイルとマイグレーション(drizzle/)をデータモデルの正本とする
// 識別子は INTEGER PRIMARY KEY、金額は円の整数、日時は UTC の UNIX 時間(ミリ秒)の整数とする
// SQLite は INTEGER の列にも小数・文字列を保存できるため、枚数・金額・残席は typeof でも整数であることを確かめる
import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";

// 購入者(3.1)
export const users = sqliteTable("users", {
  id: integer("id").primaryKey(),
  loginId: text("login_id").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
});

// 公演(3.2)
export const shows = sqliteTable("shows", {
  id: integer("id").primaryKey(),
  name: text("name").notNull().unique(),
  displayOrder: integer("display_order").notNull().unique(),
});

// 券種(3.3)
export const ticketTypes = sqliteTable(
  "ticket_types",
  {
    id: integer("id").primaryKey(),
    showId: integer("show_id")
      .notNull()
      .references(() => shows.id),
    name: text("name").notNull(),
    price: integer("price").notNull(),
    remaining: integer("remaining").notNull(),
    displayOrder: integer("display_order").notNull(),
  },
  (t) => [
    unique("ticket_types_show_name_unique").on(t.showId, t.name),
    unique("ticket_types_show_display_order_unique").on(t.showId, t.displayOrder),
    check("ticket_types_price_check", sql`typeof(${t.price}) = 'integer' AND ${t.price} >= 0`),
    check("ticket_types_remaining_check", sql`typeof(${t.remaining}) = 'integer' AND ${t.remaining} >= 0`),
  ],
);

// 購入(3.4)。同じ購入の二重の確定を、購入トークンの一意制約で防ぐ(ADR-0004)
export const purchases = sqliteTable(
  "purchases",
  {
    id: integer("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id),
    ticketTypeId: integer("ticket_type_id")
      .notNull()
      .references(() => ticketTypes.id),
    quantity: integer("quantity").notNull(),
    unitPrice: integer("unit_price").notNull(),
    totalPrice: integer("total_price").notNull(),
    purchasedAt: integer("purchased_at").notNull(),
    purchaseToken: text("purchase_token").notNull().unique(),
  },
  (t) => [
    index("purchases_user_purchased_at_idx").on(t.userId, t.purchasedAt),
    check("purchases_quantity_check", sql`typeof(${t.quantity}) = 'integer' AND ${t.quantity} BETWEEN 1 AND 4`),
    check("purchases_unit_price_check", sql`typeof(${t.unitPrice}) = 'integer' AND ${t.unitPrice} >= 0`),
    check(
      "purchases_total_price_check",
      sql`typeof(${t.totalPrice}) = 'integer' AND ${t.totalPrice} = ${t.unitPrice} * ${t.quantity}`,
    ),
  ],
);

// セッション(3.5)。セッション ID そのものは保存せず、SHA-256 のハッシュ値を主キーとする
export const sessions = sqliteTable("sessions", {
  idHash: text("id_hash").primaryKey(),
  userId: integer("user_id").references(() => users.id),
  csrfToken: text("csrf_token").notNull(),
  createdAt: integer("created_at").notNull(),
  lastAccessedAt: integer("last_accessed_at").notNull(),
  completedToken: text("completed_token"),
  flashCode: text("flash_code"),
  flashValue: integer("flash_value"),
});

// 確認中の選択(3.6)。セッションの削除に合わせて削除する
export const pendingPurchases = sqliteTable(
  "pending_purchases",
  {
    purchaseToken: text("purchase_token").primaryKey(),
    sessionIdHash: text("session_id_hash")
      .notNull()
      .references(() => sessions.idHash, { onDelete: "cascade" }),
    ticketTypeId: integer("ticket_type_id")
      .notNull()
      .references(() => ticketTypes.id),
    quantity: integer("quantity").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [
    check(
      "pending_purchases_quantity_check",
      sql`typeof(${t.quantity}) = 'integer' AND ${t.quantity} BETWEEN 1 AND 4`,
    ),
  ],
);

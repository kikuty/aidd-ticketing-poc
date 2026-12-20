// 仮の実装:テストが期待値の比較で失敗することを確かめるため、制約(CHECK、購入トークンの一意制約)を持たない
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: integer("id").primaryKey(),
  loginId: text("login_id").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
});

export const shows = sqliteTable("shows", {
  id: integer("id").primaryKey(),
  name: text("name").notNull().unique(),
  displayOrder: integer("display_order").notNull().unique(),
});

export const ticketTypes = sqliteTable("ticket_types", {
  id: integer("id").primaryKey(),
  showId: integer("show_id").notNull().references(() => shows.id),
  name: text("name").notNull(),
  price: integer("price").notNull(),
  remaining: integer("remaining").notNull(),
  displayOrder: integer("display_order").notNull(),
});

export const purchases = sqliteTable("purchases", {
  id: integer("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  ticketTypeId: integer("ticket_type_id").notNull().references(() => ticketTypes.id),
  quantity: integer("quantity").notNull(),
  unitPrice: integer("unit_price").notNull(),
  totalPrice: integer("total_price").notNull(),
  purchasedAt: integer("purchased_at").notNull(),
  purchaseToken: text("purchase_token").notNull(),
});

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

export const pendingPurchases = sqliteTable("pending_purchases", {
  purchaseToken: text("purchase_token").primaryKey(),
  sessionIdHash: text("session_id_hash")
    .notNull()
    .references(() => sessions.idHash, { onDelete: "cascade" }),
  ticketTypeId: integer("ticket_type_id").notNull().references(() => ticketTypes.id),
  quantity: integer("quantity").notNull(),
  createdAt: integer("created_at").notNull(),
});

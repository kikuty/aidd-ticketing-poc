CREATE TABLE `pending_purchases` (
	`purchase_token` text PRIMARY KEY NOT NULL,
	`session_id_hash` text NOT NULL,
	`ticket_type_id` integer NOT NULL,
	`quantity` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`session_id_hash`) REFERENCES `sessions`(`id_hash`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`ticket_type_id`) REFERENCES `ticket_types`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "pending_purchases_quantity_check" CHECK(typeof("pending_purchases"."quantity") = 'integer' AND "pending_purchases"."quantity" BETWEEN 1 AND 4)
);
--> statement-breakpoint
CREATE TABLE `purchases` (
	`id` integer PRIMARY KEY NOT NULL,
	`user_id` integer NOT NULL,
	`ticket_type_id` integer NOT NULL,
	`quantity` integer NOT NULL,
	`unit_price` integer NOT NULL,
	`total_price` integer NOT NULL,
	`purchased_at` integer NOT NULL,
	`purchase_token` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`ticket_type_id`) REFERENCES `ticket_types`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "purchases_quantity_check" CHECK(typeof("purchases"."quantity") = 'integer' AND "purchases"."quantity" BETWEEN 1 AND 4),
	CONSTRAINT "purchases_unit_price_check" CHECK(typeof("purchases"."unit_price") = 'integer' AND "purchases"."unit_price" >= 0),
	CONSTRAINT "purchases_total_price_check" CHECK(typeof("purchases"."total_price") = 'integer' AND "purchases"."total_price" = "purchases"."unit_price" * "purchases"."quantity")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `purchases_purchase_token_unique` ON `purchases` (`purchase_token`);--> statement-breakpoint
CREATE INDEX `purchases_user_purchased_at_idx` ON `purchases` (`user_id`,`purchased_at`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id_hash` text PRIMARY KEY NOT NULL,
	`user_id` integer,
	`csrf_token` text NOT NULL,
	`created_at` integer NOT NULL,
	`last_accessed_at` integer NOT NULL,
	`completed_token` text,
	`flash_code` text,
	`flash_value` integer,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `shows` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`display_order` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `shows_name_unique` ON `shows` (`name`);--> statement-breakpoint
CREATE UNIQUE INDEX `shows_display_order_unique` ON `shows` (`display_order`);--> statement-breakpoint
CREATE TABLE `ticket_types` (
	`id` integer PRIMARY KEY NOT NULL,
	`show_id` integer NOT NULL,
	`name` text NOT NULL,
	`price` integer NOT NULL,
	`remaining` integer NOT NULL,
	`display_order` integer NOT NULL,
	FOREIGN KEY (`show_id`) REFERENCES `shows`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "ticket_types_price_check" CHECK(typeof("ticket_types"."price") = 'integer' AND "ticket_types"."price" >= 0),
	CONSTRAINT "ticket_types_remaining_check" CHECK(typeof("ticket_types"."remaining") = 'integer' AND "ticket_types"."remaining" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ticket_types_show_name_unique` ON `ticket_types` (`show_id`,`name`);--> statement-breakpoint
CREATE UNIQUE INDEX `ticket_types_show_display_order_unique` ON `ticket_types` (`show_id`,`display_order`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` integer PRIMARY KEY NOT NULL,
	`login_id` text NOT NULL,
	`password_hash` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_login_id_unique` ON `users` (`login_id`);
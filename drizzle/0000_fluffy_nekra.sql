CREATE TABLE `players` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`team` text NOT NULL,
	`position` text NOT NULL,
	`jersey_number` integer,
	`birth_date` text,
	`image_url` text,
	`grade` text NOT NULL,
	`opening_price` integer NOT NULL,
	`current_price` integer NOT NULL,
	`total_supply` integer NOT NULL,
	`listed_at` integer NOT NULL,
	`active` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `portfolios` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`player_id` integer NOT NULL,
	`quantity` integer DEFAULT 0 NOT NULL,
	`average_buy_price` integer DEFAULT 0 NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `player_price_history` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`player_id` integer NOT NULL,
	`previous_price` integer NOT NULL,
	`new_price` integer NOT NULL,
	`change_rate` real NOT NULL,
	`season_performance_score` real NOT NULL,
	`market_demand_score` real NOT NULL,
	`recent_three_year_score` real NOT NULL,
	`composite_score` real NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `system_settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`season_performance_weight` real DEFAULT 0.4 NOT NULL,
	`market_demand_weight` real DEFAULT 0.4 NOT NULL,
	`recent_three_year_weight` real DEFAULT 0.2 NOT NULL,
	`max_daily_increase_rate` real DEFAULT 0.2 NOT NULL,
	`max_daily_decrease_rate` real DEFAULT 0.2 NOT NULL,
	`minimum_player_price` integer DEFAULT 100 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`player_id` integer NOT NULL,
	`transaction_type` text NOT NULL,
	`quantity` integer NOT NULL,
	`price` integer NOT NULL,
	`total_amount` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`email` text NOT NULL,
	`balance` integer DEFAULT 1000000 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);
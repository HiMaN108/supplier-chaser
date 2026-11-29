CREATE TABLE `promises` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`order_id` integer NOT NULL,
	`supplier_id` integer NOT NULL,
	`call_id` integer,
	`promised_date` text NOT NULL,
	`quantity` integer,
	`quote` text,
	`status` text DEFAULT 'open' NOT NULL,
	`note` text,
	`made_at` text NOT NULL,
	`resolved_at` text,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`supplier_id`) REFERENCES `suppliers`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE TABLE `survey_responses` (
	`id` text PRIMARY KEY NOT NULL,
	`version` text NOT NULL,
	`mode` text NOT NULL,
	`store` text NOT NULL,
	`experiment_group` integer NOT NULL,
	`meal_index` integer NOT NULL,
	`created_at` text NOT NULL,
	`submitted_at` text,
	`answers_json` text,
	`customer_segment` text,
	`duration_seconds` integer,
	`receipt` text
);

CREATE TABLE `authenticators` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`sealed_secret` text NOT NULL,
	`last_step` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "authenticators_name_length" CHECK(length("authenticators"."name") between 1 and 40)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `authenticators_name_key` ON `authenticators` (`user_id`,lower("name"));--> statement-breakpoint
CREATE TABLE `backup_codes` (
	`code_hash` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `backup_codes_user_idx` ON `backup_codes` (`user_id`);--> statement-breakpoint
CREATE TABLE `email_tokens` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`purpose` text NOT NULL,
	`expires_at` integer NOT NULL,
	`new_email` text,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "email_tokens_purpose_valid" CHECK("email_tokens"."purpose" in ('verify_email', 'reset_password', 'change_email')),
	CONSTRAINT "email_tokens_new_email" CHECK(("email_tokens"."purpose" = 'change_email') = ("email_tokens"."new_email" is not null)
        and "email_tokens"."new_email" is lower("email_tokens"."new_email"))
);
--> statement-breakpoint
CREATE INDEX `email_tokens_user_purpose_idx` ON `email_tokens` (`user_id`,`purpose`);--> statement-breakpoint
CREATE TABLE `linked_accounts` (
	`provider` text NOT NULL,
	`subject` text NOT NULL,
	`user_id` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`provider`, `subject`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "linked_accounts_provider_valid" CHECK("linked_accounts"."provider" in ('google', 'apple'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `linked_accounts_user_provider_key` ON `linked_accounts` (`user_id`,`provider`);--> statement-breakpoint
CREATE TABLE `login_challenges` (
	`challenge_hash` text PRIMARY KEY NOT NULL,
	`purpose` text NOT NULL,
	`user_id` text,
	`data` text NOT NULL,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "login_challenges_purpose_valid" CHECK("login_challenges"."purpose" in ('oauth', 'passkey_login', 'passkey_register')),
	CONSTRAINT "login_challenges_data_json" CHECK(json_valid("login_challenges"."data"))
);
--> statement-breakpoint
CREATE INDEX `login_challenges_user_idx` ON `login_challenges` (`user_id`);--> statement-breakpoint
CREATE INDEX `login_challenges_expires_idx` ON `login_challenges` (`expires_at`);--> statement-breakpoint
CREATE TABLE `passkeys` (
	`credential_id` text PRIMARY KEY NOT NULL,
	`public_key` text NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`sign_count` integer DEFAULT 0 NOT NULL,
	`transports` text NOT NULL,
	`created_at` integer NOT NULL,
	`last_used_at` integer,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "passkeys_name_length" CHECK(length("passkeys"."name") <= 60),
	CONSTRAINT "passkeys_transports_json" CHECK(json_valid("passkeys"."transports"))
);
--> statement-breakpoint
CREATE INDEX `passkeys_user_idx` ON `passkeys` (`user_id`);--> statement-breakpoint
CREATE TABLE `rate_limits` (
	`key` text PRIMARY KEY NOT NULL,
	`count` integer NOT NULL,
	`resets_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `rate_limits_resets_idx` ON `rate_limits` (`resets_at`);--> statement-breakpoint
CREATE TABLE `session_tokens` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`kind` text NOT NULL,
	`expires_at` integer NOT NULL,
	`used_at` integer,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "session_tokens_kind_valid" CHECK("session_tokens"."kind" in ('cookie', 'access', 'refresh'))
);
--> statement-breakpoint
CREATE INDEX `session_tokens_session_idx` ON `session_tokens` (`session_id`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`client` text NOT NULL,
	`second_step_at` integer,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "sessions_client_valid" CHECK("sessions"."client" in ('web', 'mobile'))
);
--> statement-breakpoint
CREATE INDEX `sessions_user_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE TABLE `user_credentials` (
	`user_id` text PRIMARY KEY NOT NULL,
	`password_hash` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`display_name` text NOT NULL,
	`email_verified_at` integer,
	`status` text DEFAULT 'active' NOT NULL,
	`platform_role` text,
	`created_at` integer NOT NULL,
	`avatar_id` text,
	CONSTRAINT "users_email_lowercase" CHECK("users"."email" = lower("users"."email")),
	CONSTRAINT "users_display_name_length" CHECK(length("users"."display_name") <= 120),
	CONSTRAINT "users_status_valid" CHECK("users"."status" in ('active', 'suspended')),
	CONSTRAINT "users_platform_role_valid" CHECK("users"."platform_role" in ('super_admin'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_key` ON `users` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_avatar_id_key` ON `users` (`avatar_id`);--> statement-breakpoint
CREATE TABLE `circle_events` (
	`id` text PRIMARY KEY NOT NULL,
	`circle_id` text NOT NULL,
	`actor_id` text,
	`action` text NOT NULL,
	`subject` text NOT NULL,
	`from_role` text,
	`to_role` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`circle_id`) REFERENCES `circles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "circle_events_action_valid" CHECK("circle_events"."action" in ('created', 'renamed', 'deleted', 'invited', 'invitation_revoked', 'invitation_declined', 'joined', 'role_changed', 'removed', 'left', 'ownership_transferred', 'person_added', 'person_updated', 'person_removed', 'task_added', 'task_updated', 'task_taken', 'task_completed', 'task_reopened', 'task_removed', 'event_added', 'event_updated', 'event_removed', 'receipt_added', 'receipt_updated', 'receipt_removed')),
	CONSTRAINT "circle_events_from_role_valid" CHECK("circle_events"."from_role" in ('owner', 'admin', 'caregiver', 'viewer')),
	CONSTRAINT "circle_events_to_role_valid" CHECK("circle_events"."to_role" in ('owner', 'admin', 'caregiver', 'viewer'))
);
--> statement-breakpoint
CREATE INDEX `circle_events_circle_idx` ON `circle_events` (`circle_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `circle_events_actor_idx` ON `circle_events` (`actor_id`);--> statement-breakpoint
CREATE TABLE `circle_invitations` (
	`id` text PRIMARY KEY NOT NULL,
	`circle_id` text NOT NULL,
	`email` text NOT NULL,
	`role` text NOT NULL,
	`invited_by` text,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`circle_id`) REFERENCES `circles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`invited_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "circle_invitations_email_lowercase" CHECK("circle_invitations"."email" = lower("circle_invitations"."email")),
	CONSTRAINT "circle_invitations_role_valid" CHECK("circle_invitations"."role" in ('admin', 'caregiver', 'viewer'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `circle_invitations_circle_email_key` ON `circle_invitations` (`circle_id`,`email`);--> statement-breakpoint
CREATE INDEX `circle_invitations_email_idx` ON `circle_invitations` (`email`);--> statement-breakpoint
CREATE INDEX `circle_invitations_invited_by_idx` ON `circle_invitations` (`invited_by`);--> statement-breakpoint
CREATE TABLE `circle_members` (
	`circle_id` text NOT NULL,
	`user_id` text NOT NULL,
	`role` text NOT NULL,
	`joined_at` integer NOT NULL,
	`position` integer,
	`color` text,
	`icon` text,
	PRIMARY KEY(`circle_id`, `user_id`),
	FOREIGN KEY (`circle_id`) REFERENCES `circles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "circle_members_role_valid" CHECK("circle_members"."role" in ('owner', 'admin', 'caregiver', 'viewer')),
	CONSTRAINT "circle_members_icon_valid" CHECK("circle_members"."icon" in ('people', 'house', 'heart', 'baby', 'palm', 'paw', 'school', 'book', 'plane', 'car', 'star', 'store', 'food', 'cake', 'coffee', 'clothes', 'scissors', 'flower', 'palette', 'camera', 'laptop', 'tools', 'truck', 'box')),
	CONSTRAINT "circle_members_color_valid" CHECK("circle_members"."color" in ('teal', 'blue', 'violet', 'pink', 'red', 'orange', 'lime', 'cyan'))
);
--> statement-breakpoint
CREATE INDEX `circle_members_user_idx` ON `circle_members` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `circle_members_owner_key` ON `circle_members` (`circle_id`) WHERE "circle_members"."role" = 'owner';--> statement-breakpoint
CREATE TABLE `circles` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`created_at` integer NOT NULL,
	`deleted_at` integer,
	CONSTRAINT "circles_name_length" CHECK(length(trim("circles"."name")) between 1 and 120)
);
--> statement-breakpoint
CREATE TABLE `persons` (
	`id` text PRIMARY KEY NOT NULL,
	`circle_id` text NOT NULL,
	`full_name` text NOT NULL,
	`linked_user_id` text,
	`created_at` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`circle_id`) REFERENCES `circles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`circle_id`,`linked_user_id`) REFERENCES `circle_members`(`circle_id`,`user_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "persons_full_name_length" CHECK(length(trim("persons"."full_name")) between 1 and 160)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `persons_circle_linked_user_key` ON `persons` (`circle_id`,`linked_user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `persons_id_circle_key` ON `persons` (`id`,`circle_id`);--> statement-breakpoint
CREATE TABLE `provider_keys` (
	`id` text PRIMARY KEY NOT NULL,
	`circle_id` text NOT NULL,
	`provider` text NOT NULL,
	`name` text NOT NULL,
	`encrypted_key` text NOT NULL,
	`master_key_version` integer NOT NULL,
	`hint` text NOT NULL,
	`created_by` text,
	`created_at` integer NOT NULL,
	`last_used_at` integer,
	FOREIGN KEY (`circle_id`) REFERENCES `circles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "provider_keys_name_length" CHECK(length("provider_keys"."name") <= 60),
	CONSTRAINT "provider_keys_hint_length" CHECK(length("provider_keys"."hint") <= 4)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `provider_keys_name_key` ON `provider_keys` (`circle_id`,`provider`,`name`);--> statement-breakpoint
CREATE INDEX `provider_keys_created_by_idx` ON `provider_keys` (`created_by`);--> statement-breakpoint
CREATE TABLE `personal_tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`title` text NOT NULL,
	`due_on` text,
	`due_at` text,
	`repeat` text,
	`weekdays` text,
	`repeat_from` text,
	`is_bill` integer DEFAULT false NOT NULL,
	`amount_sen` integer,
	`paid_on` text,
	`category` text,
	`is_receipt` integer DEFAULT false NOT NULL,
	`photo_id` text,
	`items` text,
	`details` text,
	`created_at` integer NOT NULL,
	`completed_at` integer,
	`business_id` text,
	FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`business_id`,`owner_id`) REFERENCES `tax_profiles`(`id`,`user_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "personal_tasks_title_length" CHECK(length(trim("personal_tasks"."title")) between 1 and 200),
	CONSTRAINT "personal_tasks_due_on_date" CHECK("personal_tasks"."due_on" is null or "personal_tasks"."due_on" is date("personal_tasks"."due_on")),
	CONSTRAINT "personal_tasks_due_at_time" CHECK("personal_tasks"."due_at" is null or ("personal_tasks"."due_on" is not null and "personal_tasks"."due_at" is strftime('%H:%M', "personal_tasks"."due_at"))),
	CONSTRAINT "personal_tasks_repeat_valid" CHECK("personal_tasks"."repeat" is null or ("personal_tasks"."repeat" in ('weekly', 'monthly', 'yearly') and "personal_tasks"."due_on" is not null)),
	CONSTRAINT "personal_tasks_weekdays_valid" CHECK(("personal_tasks"."repeat" is 'weekly') = ("personal_tasks"."weekdays" is not null) and ("personal_tasks"."weekdays" is null or (length("personal_tasks"."weekdays") between 1 and 7 and "personal_tasks"."weekdays" not glob '*[^1-7]*'))),
	CONSTRAINT "personal_tasks_repeat_from_date" CHECK(("personal_tasks"."repeat" is null) = ("personal_tasks"."repeat_from" is null) and ("personal_tasks"."repeat_from" is null or "personal_tasks"."repeat_from" is date("personal_tasks"."repeat_from"))),
	CONSTRAINT "personal_tasks_bill_valid" CHECK("personal_tasks"."is_bill" in (0, 1) and ("personal_tasks"."is_bill" = 0 or "personal_tasks"."due_on" is not null) and ("personal_tasks"."amount_sen" is null or ("personal_tasks"."is_bill" = 1 and "personal_tasks"."amount_sen" between 1 and 99999999))),
	CONSTRAINT "personal_tasks_paid_valid" CHECK(("personal_tasks"."is_bill" = 1 and "personal_tasks"."completed_at" is not null) = ("personal_tasks"."paid_on" is not null) and ("personal_tasks"."paid_on" is null or ("personal_tasks"."amount_sen" is not null and "personal_tasks"."paid_on" is date("personal_tasks"."paid_on")))),
	CONSTRAINT "personal_tasks_category_valid" CHECK(("personal_tasks"."is_bill" = 1) = ("personal_tasks"."category" is not null) and case when "personal_tasks"."business_id" is null then "personal_tasks"."category" in ('electricity', 'water', 'internet', 'housing', 'insurance', 'fees', 'other_bill', 'groceries', 'dining', 'transport', 'health', 'children', 'other') else "personal_tasks"."category" in ('stock', 'packaging', 'delivery', 'advertising', 'premises', 'equipment', 'utilities', 'other_business') end),
	CONSTRAINT "personal_tasks_receipt_valid" CHECK("personal_tasks"."is_receipt" in (0, 1) and ("personal_tasks"."is_receipt" = 0 or ("personal_tasks"."paid_on" is not null and "personal_tasks"."repeat" is null))),
	CONSTRAINT "personal_tasks_photo_paid" CHECK("personal_tasks"."photo_id" is null or "personal_tasks"."paid_on" is not null),
	CONSTRAINT "personal_tasks_items_valid" CHECK("personal_tasks"."items" is null or ("personal_tasks"."is_receipt" = 1 and json_valid("personal_tasks"."items"))),
	CONSTRAINT "personal_tasks_details_valid" CHECK("personal_tasks"."details" is null or ("personal_tasks"."is_receipt" = 1 and json_valid("personal_tasks"."details"))),
	CONSTRAINT "personal_tasks_business_bill" CHECK("personal_tasks"."business_id" is null or "personal_tasks"."is_bill" = 1)
);
--> statement-breakpoint
CREATE INDEX `personal_tasks_owner_idx` ON `personal_tasks` (`owner_id`,`completed_at`);--> statement-breakpoint
CREATE INDEX `personal_tasks_paid_idx` ON `personal_tasks` (`owner_id`,`paid_on`);--> statement-breakpoint
CREATE UNIQUE INDEX `personal_tasks_photo_id_key` ON `personal_tasks` (`photo_id`);--> statement-breakpoint
CREATE INDEX `personal_tasks_business_idx` ON `personal_tasks` (`business_id`);--> statement-breakpoint
CREATE TABLE `tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`circle_id` text NOT NULL,
	`person_id` text,
	`title` text NOT NULL,
	`due_on` text,
	`due_at` text,
	`repeat` text,
	`weekdays` text,
	`repeat_from` text,
	`is_bill` integer DEFAULT false NOT NULL,
	`amount_sen` integer,
	`paid_on` text,
	`category` text,
	`is_receipt` integer DEFAULT false NOT NULL,
	`photo_id` text,
	`items` text,
	`details` text,
	`assignee_id` text,
	`created_by` text,
	`created_at` integer NOT NULL,
	`completed_at` integer,
	`completed_by` text,
	FOREIGN KEY (`circle_id`) REFERENCES `circles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`completed_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`person_id`,`circle_id`) REFERENCES `persons`(`id`,`circle_id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`circle_id`,`assignee_id`) REFERENCES `circle_members`(`circle_id`,`user_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "tasks_title_length" CHECK(length(trim("tasks"."title")) between 1 and 200),
	CONSTRAINT "tasks_due_on_date" CHECK("tasks"."due_on" is null or "tasks"."due_on" is date("tasks"."due_on")),
	CONSTRAINT "tasks_due_at_time" CHECK("tasks"."due_at" is null or ("tasks"."due_on" is not null and "tasks"."due_at" is strftime('%H:%M', "tasks"."due_at"))),
	CONSTRAINT "tasks_repeat_valid" CHECK("tasks"."repeat" is null or ("tasks"."repeat" in ('weekly', 'monthly', 'yearly') and "tasks"."due_on" is not null)),
	CONSTRAINT "tasks_weekdays_valid" CHECK(("tasks"."repeat" is 'weekly') = ("tasks"."weekdays" is not null) and ("tasks"."weekdays" is null or (length("tasks"."weekdays") between 1 and 7 and "tasks"."weekdays" not glob '*[^1-7]*'))),
	CONSTRAINT "tasks_repeat_from_date" CHECK(("tasks"."repeat" is null) = ("tasks"."repeat_from" is null) and ("tasks"."repeat_from" is null or "tasks"."repeat_from" is date("tasks"."repeat_from"))),
	CONSTRAINT "tasks_bill_valid" CHECK("tasks"."is_bill" in (0, 1) and ("tasks"."is_bill" = 0 or "tasks"."due_on" is not null) and ("tasks"."amount_sen" is null or ("tasks"."is_bill" = 1 and "tasks"."amount_sen" between 1 and 99999999))),
	CONSTRAINT "tasks_paid_valid" CHECK(("tasks"."is_bill" = 1 and "tasks"."completed_at" is not null) = ("tasks"."paid_on" is not null) and ("tasks"."paid_on" is null or ("tasks"."amount_sen" is not null and "tasks"."paid_on" is date("tasks"."paid_on")))),
	CONSTRAINT "tasks_category_valid" CHECK(("tasks"."is_bill" = 1) = ("tasks"."category" is not null) and "tasks"."category" in ('electricity', 'water', 'internet', 'housing', 'insurance', 'fees', 'other_bill', 'groceries', 'dining', 'transport', 'health', 'children', 'other')),
	CONSTRAINT "tasks_receipt_valid" CHECK("tasks"."is_receipt" in (0, 1) and ("tasks"."is_receipt" = 0 or ("tasks"."paid_on" is not null and "tasks"."repeat" is null))),
	CONSTRAINT "tasks_photo_paid" CHECK("tasks"."photo_id" is null or "tasks"."paid_on" is not null),
	CONSTRAINT "tasks_items_valid" CHECK("tasks"."items" is null or ("tasks"."is_receipt" = 1 and json_valid("tasks"."items"))),
	CONSTRAINT "tasks_details_valid" CHECK("tasks"."details" is null or ("tasks"."is_receipt" = 1 and json_valid("tasks"."details")))
);
--> statement-breakpoint
CREATE INDEX `tasks_circle_idx` ON `tasks` (`circle_id`,`completed_at`);--> statement-breakpoint
CREATE INDEX `tasks_paid_idx` ON `tasks` (`circle_id`,`paid_on`);--> statement-breakpoint
CREATE INDEX `tasks_person_idx` ON `tasks` (`person_id`);--> statement-breakpoint
CREATE INDEX `tasks_assignee_idx` ON `tasks` (`circle_id`,`assignee_id`);--> statement-breakpoint
CREATE INDEX `tasks_created_by_idx` ON `tasks` (`created_by`);--> statement-breakpoint
CREATE INDEX `tasks_completed_by_idx` ON `tasks` (`completed_by`);--> statement-breakpoint
CREATE UNIQUE INDEX `tasks_photo_id_key` ON `tasks` (`photo_id`);--> statement-breakpoint
CREATE TABLE `calendar_events` (
	`id` text PRIMARY KEY NOT NULL,
	`circle_id` text NOT NULL,
	`title` text NOT NULL,
	`day` text NOT NULL,
	`starts_at` text,
	`ends_on` text,
	`ends_at` text,
	`place` text,
	`label` text,
	`notes` text,
	`repeat` text,
	`created_by` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`circle_id`) REFERENCES `circles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "calendar_events_title_length" CHECK(length(trim("calendar_events"."title")) between 1 and 200),
	CONSTRAINT "calendar_events_day_date" CHECK("calendar_events"."day" is date("calendar_events"."day")),
	CONSTRAINT "calendar_events_starts_at_time" CHECK("calendar_events"."starts_at" is null or "calendar_events"."starts_at" is strftime('%H:%M', "calendar_events"."starts_at")),
	CONSTRAINT "calendar_events_ends_on_date" CHECK("calendar_events"."ends_on" is null or ("calendar_events"."ends_on" is date("calendar_events"."ends_on") and "calendar_events"."ends_on" > "calendar_events"."day")),
	CONSTRAINT "calendar_events_ends_at_time" CHECK("calendar_events"."ends_at" is null or ("calendar_events"."ends_at" is strftime('%H:%M', "calendar_events"."ends_at")
        and "calendar_events"."starts_at" is not null
        and ("calendar_events"."ends_on" is not null or "calendar_events"."ends_at" > "calendar_events"."starts_at"))),
	CONSTRAINT "calendar_events_place_length" CHECK(length(trim("calendar_events"."place")) between 1 and 200),
	CONSTRAINT "calendar_events_label_valid" CHECK("calendar_events"."label" in ('gathering', 'birthday', 'health', 'school', 'work', 'travel')),
	CONSTRAINT "calendar_events_notes_length" CHECK(length(trim("calendar_events"."notes")) between 1 and 1000),
	CONSTRAINT "calendar_events_repeat_valid" CHECK("calendar_events"."repeat" in ('yearly')),
	CONSTRAINT "calendar_events_repeat_apart" CHECK("calendar_events"."repeat" is null or "calendar_events"."ends_on" is null or "calendar_events"."ends_on" < date("calendar_events"."day", '+1 year', '-1 day'))
);
--> statement-breakpoint
CREATE INDEX `calendar_events_circle_idx` ON `calendar_events` (`circle_id`,`day`);--> statement-breakpoint
CREATE INDEX `calendar_events_created_by_idx` ON `calendar_events` (`created_by`);--> statement-breakpoint
CREATE TABLE `personal_events` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`title` text NOT NULL,
	`day` text NOT NULL,
	`starts_at` text,
	`ends_on` text,
	`ends_at` text,
	`place` text,
	`label` text,
	`notes` text,
	`repeat` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "personal_events_title_length" CHECK(length(trim("personal_events"."title")) between 1 and 200),
	CONSTRAINT "personal_events_day_date" CHECK("personal_events"."day" is date("personal_events"."day")),
	CONSTRAINT "personal_events_starts_at_time" CHECK("personal_events"."starts_at" is null or "personal_events"."starts_at" is strftime('%H:%M', "personal_events"."starts_at")),
	CONSTRAINT "personal_events_ends_on_date" CHECK("personal_events"."ends_on" is null or ("personal_events"."ends_on" is date("personal_events"."ends_on") and "personal_events"."ends_on" > "personal_events"."day")),
	CONSTRAINT "personal_events_ends_at_time" CHECK("personal_events"."ends_at" is null or ("personal_events"."ends_at" is strftime('%H:%M', "personal_events"."ends_at")
        and "personal_events"."starts_at" is not null
        and ("personal_events"."ends_on" is not null or "personal_events"."ends_at" > "personal_events"."starts_at"))),
	CONSTRAINT "personal_events_place_length" CHECK(length(trim("personal_events"."place")) between 1 and 200),
	CONSTRAINT "personal_events_label_valid" CHECK("personal_events"."label" in ('gathering', 'birthday', 'health', 'school', 'work', 'travel')),
	CONSTRAINT "personal_events_notes_length" CHECK(length(trim("personal_events"."notes")) between 1 and 1000),
	CONSTRAINT "personal_events_repeat_valid" CHECK("personal_events"."repeat" in ('yearly')),
	CONSTRAINT "personal_events_repeat_apart" CHECK("personal_events"."repeat" is null or "personal_events"."ends_on" is null or "personal_events"."ends_on" < date("personal_events"."day", '+1 year', '-1 day'))
);
--> statement-breakpoint
CREATE INDEX `personal_events_owner_idx` ON `personal_events` (`owner_id`,`day`);--> statement-breakpoint
CREATE TABLE `addresses` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`label` text NOT NULL,
	`line` text NOT NULL,
	`postcode` text NOT NULL,
	`city` text NOT NULL,
	`state` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "addresses_label_length" CHECK(length(trim("addresses"."label")) between 1 and 40)
);
--> statement-breakpoint
CREATE INDEX `addresses_user_idx` ON `addresses` (`user_id`);--> statement-breakpoint
CREATE TABLE `business_customers` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`business_id` text NOT NULL,
	`name` text NOT NULL,
	`phone` text,
	`line` text,
	`postcode` text,
	`city` text,
	`state` text,
	`note` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`business_id`,`owner_id`) REFERENCES `tax_profiles`(`id`,`user_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "business_customers_name_length" CHECK(length("business_customers"."name") between 1 and 200),
	CONSTRAINT "business_customers_address_whole" CHECK(("business_customers"."line" is null) + ("business_customers"."postcode" is null) + ("business_customers"."city" is null) + ("business_customers"."state" is null) in (0, 4)),
	CONSTRAINT "business_customers_note_length" CHECK(length("business_customers"."note") <= 500)
);
--> statement-breakpoint
CREATE INDEX `business_customers_owner_idx` ON `business_customers` (`owner_id`);--> statement-breakpoint
CREATE INDEX `business_customers_business_idx` ON `business_customers` (`business_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `business_customers_id_business_key` ON `business_customers` (`id`,`business_id`);--> statement-breakpoint
CREATE TABLE `business_sales` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`business_id` text NOT NULL,
	`sold_on` text NOT NULL,
	`amount_sen` integer NOT NULL,
	`note` text,
	`customer_id` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`business_id`,`owner_id`) REFERENCES `tax_profiles`(`id`,`user_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`customer_id`,`business_id`) REFERENCES `business_customers`(`id`,`business_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "business_sales_amount_valid" CHECK("business_sales"."amount_sen" > 0),
	CONSTRAINT "business_sales_note_length" CHECK(length("business_sales"."note") <= 200)
);
--> statement-breakpoint
CREATE INDEX `business_sales_customer_idx` ON `business_sales` (`customer_id`);--> statement-breakpoint
CREATE INDEX `business_sales_owner_idx` ON `business_sales` (`owner_id`,`sold_on`);--> statement-breakpoint
CREATE INDEX `business_sales_business_idx` ON `business_sales` (`business_id`);--> statement-breakpoint
CREATE TABLE `profile_shares` (
	`circle_id` text NOT NULL,
	`user_id` text NOT NULL,
	`phone` integer DEFAULT false NOT NULL,
	`birth_date` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`circle_id`, `user_id`),
	FOREIGN KEY (`circle_id`,`user_id`) REFERENCES `circle_members`(`circle_id`,`user_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `profile_shares_user_idx` ON `profile_shares` (`user_id`);--> statement-breakpoint
CREATE TABLE `profiles` (
	`user_id` text PRIMARY KEY NOT NULL,
	`phone` text,
	`birth_date` text,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "profiles_phone_length" CHECK(length("profiles"."phone") <= 20),
	CONSTRAINT "profiles_birth_date_date" CHECK("profiles"."birth_date" is null or "profiles"."birth_date" is date("profiles"."birth_date"))
);
--> statement-breakpoint
CREATE TABLE `tax_profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`id_type` text NOT NULL,
	`name` text NOT NULL,
	`sealed` text NOT NULL,
	`sst_no` text,
	`email` text,
	`phone` text,
	`address_id` text,
	`checked_at` integer,
	`icon` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`address_id`) REFERENCES `addresses`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "tax_profiles_id_type_valid" CHECK("tax_profiles"."id_type" in ('NRIC', 'PASSPORT', 'ARMY', 'BRN')),
	CONSTRAINT "tax_profiles_icon_valid" CHECK("tax_profiles"."icon" in ('people', 'house', 'heart', 'baby', 'palm', 'paw', 'school', 'book', 'plane', 'car', 'star', 'store', 'food', 'cake', 'coffee', 'clothes', 'scissors', 'flower', 'palette', 'camera', 'laptop', 'tools', 'truck', 'box')),
	CONSTRAINT "tax_profiles_name_length" CHECK(length(trim("tax_profiles"."name")) between 1 and 300)
);
--> statement-breakpoint
CREATE INDEX `tax_profiles_user_idx` ON `tax_profiles` (`user_id`);--> statement-breakpoint
CREATE INDEX `tax_profiles_address_idx` ON `tax_profiles` (`address_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `tax_profiles_id_user_key` ON `tax_profiles` (`id`,`user_id`);--> statement-breakpoint
CREATE TABLE `vehicle_services` (
	`id` text PRIMARY KEY NOT NULL,
	`vehicle_id` text NOT NULL,
	`kind` text NOT NULL,
	`serviced_on` text NOT NULL,
	`mileage_km` integer,
	`workshop` text,
	`cost_sen` integer,
	`note` text,
	`next_on` text,
	`next_mileage_km` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "vehicle_services_kind_valid" CHECK("vehicle_services"."kind" in ('routine', 'tyres', 'brakes', 'battery', 'aircond', 'repair', 'other')),
	CONSTRAINT "vehicle_services_dates" CHECK("vehicle_services"."serviced_on" is date("vehicle_services"."serviced_on")
        and ("vehicle_services"."next_on" is null or "vehicle_services"."next_on" is date("vehicle_services"."next_on"))),
	CONSTRAINT "vehicle_services_numbers" CHECK(coalesce("vehicle_services"."mileage_km", 0) >= 0 and coalesce("vehicle_services"."cost_sen", 0) >= 0
        and coalesce("vehicle_services"."next_mileage_km", 0) >= 0)
);
--> statement-breakpoint
CREATE INDEX `vehicle_services_vehicle_idx` ON `vehicle_services` (`vehicle_id`,`serviced_on`);--> statement-breakpoint
CREATE TABLE `vehicle_shares` (
	`circle_id` text NOT NULL,
	`vehicle_id` text NOT NULL,
	`owner_id` text NOT NULL,
	`level` text NOT NULL,
	PRIMARY KEY(`circle_id`, `vehicle_id`),
	FOREIGN KEY (`vehicle_id`,`owner_id`) REFERENCES `vehicles`(`id`,`owner_id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`circle_id`,`owner_id`) REFERENCES `circle_members`(`circle_id`,`user_id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "vehicle_shares_level_valid" CHECK("vehicle_shares"."level" in ('info', 'services'))
);
--> statement-breakpoint
CREATE INDEX `vehicle_shares_vehicle_idx` ON `vehicle_shares` (`vehicle_id`);--> statement-breakpoint
CREATE INDEX `vehicle_shares_member_idx` ON `vehicle_shares` (`circle_id`,`owner_id`);--> statement-breakpoint
CREATE TABLE `vehicles` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`name` text NOT NULL,
	`plate` text NOT NULL,
	`road_tax_on` text,
	`insurance_on` text,
	`kind` text NOT NULL,
	`brand_id` text,
	`model_id` text,
	`variant_id` text,
	`brand` text,
	`model` text,
	`variant` text,
	`year` integer,
	`color` text,
	`fuel` text,
	`transmission` text,
	`engine_cc` integer,
	`chassis_number` text,
	`engine_number` text,
	`created_at` integer NOT NULL,
	`numbers_at` integer NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`brand_id`) REFERENCES `vehicle_brands`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`model_id`,`brand_id`) REFERENCES `vehicle_models`(`id`,`brand_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`variant_id`,`model_id`) REFERENCES `vehicle_variants`(`id`,`model_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "vehicles_catalog" CHECK(("vehicles"."model_id" is null or "vehicles"."brand_id" is not null)
        and ("vehicles"."variant_id" is null or "vehicles"."model_id" is not null)
        and ("vehicles"."brand_id" is null or "vehicles"."brand" is null)
        and ("vehicles"."model_id" is null or "vehicles"."model" is null)
        and ("vehicles"."variant_id" is null or "vehicles"."variant" is null)),
	CONSTRAINT "vehicles_kind_valid" CHECK("vehicles"."kind" in ('car', 'suv', 'mpv', 'pickup', 'van', 'motorcycle', 'lorry', 'other')),
	CONSTRAINT "vehicles_fuel_valid" CHECK("vehicles"."fuel" in ('petrol', 'diesel', 'hybrid', 'electric')),
	CONSTRAINT "vehicles_transmission_valid" CHECK("vehicles"."transmission" in ('auto', 'manual')),
	CONSTRAINT "vehicles_numbers" CHECK(coalesce("vehicles"."year", 2000) between 1900 and 2100
        and coalesce("vehicles"."engine_cc", 1) > 0),
	CONSTRAINT "vehicles_name_length" CHECK(length(trim("vehicles"."name")) between 1 and 80),
	CONSTRAINT "vehicles_plate_length" CHECK(length(trim("vehicles"."plate")) between 1 and 15),
	CONSTRAINT "vehicles_dates" CHECK(("vehicles"."road_tax_on" is null or "vehicles"."road_tax_on" is date("vehicles"."road_tax_on"))
        and ("vehicles"."insurance_on" is null or "vehicles"."insurance_on" is date("vehicles"."insurance_on")))
);
--> statement-breakpoint
CREATE INDEX `vehicles_plate_idx` ON `vehicles` (`plate`);--> statement-breakpoint
CREATE INDEX `vehicles_chassis_idx` ON `vehicles` (`chassis_number`);--> statement-breakpoint
CREATE UNIQUE INDEX `vehicles_id_owner_key` ON `vehicles` (`id`,`owner_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `vehicles_owner_plate_key` ON `vehicles` (`owner_id`,`plate`);--> statement-breakpoint
CREATE UNIQUE INDEX `vehicles_owner_chassis_key` ON `vehicles` (`owner_id`,`chassis_number`);--> statement-breakpoint
CREATE TABLE `ai_settings` (
	`use` text PRIMARY KEY NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`provider` text NOT NULL,
	`model` text NOT NULL,
	`reasoning` text NOT NULL,
	CONSTRAINT "ai_settings_is_active_valid" CHECK("ai_settings"."is_active" in (0, 1)),
	CONSTRAINT "ai_settings_use_length" CHECK(length("ai_settings"."use") between 1 and 40),
	CONSTRAINT "ai_settings_provider_length" CHECK(length("ai_settings"."provider") between 1 and 40),
	CONSTRAINT "ai_settings_model_length" CHECK(length("ai_settings"."model") between 1 and 100),
	CONSTRAINT "ai_settings_reasoning_valid" CHECK("ai_settings"."reasoning" in ('off', 'low', 'medium', 'high', 'xhigh', 'max'))
);
--> statement-breakpoint
CREATE TABLE `file_erasures` (
	`kind` text NOT NULL,
	`subject_id` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`kind`, `subject_id`),
	CONSTRAINT "file_erasures_kind_valid" CHECK("file_erasures"."kind" in ('user', 'avatar', 'circle'))
);
--> statement-breakpoint
CREATE TABLE `postcodes` (
	`id` text PRIMARY KEY NOT NULL,
	`postcode` text NOT NULL,
	`city` text NOT NULL,
	`state` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT "postcodes_postcode_digits" CHECK("postcodes"."postcode" glob '[0-9][0-9][0-9][0-9][0-9]'),
	CONSTRAINT "postcodes_city_length" CHECK(length(trim("postcodes"."city")) between 1 and 60)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `postcodes_place_key` ON `postcodes` (`postcode`,lower("city"),`state`);--> statement-breakpoint
CREATE TABLE `system_events` (
	`id` text PRIMARY KEY NOT NULL,
	`actor_id` text,
	`action` text NOT NULL,
	`user_id` text,
	`subject` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "system_events_action_valid" CHECK("system_events"."action" in ('account_suspended', 'account_restored', 'circle_erased', 'ai_changed'))
);
--> statement-breakpoint
CREATE INDEX `system_events_actor_idx` ON `system_events` (`actor_id`);--> statement-breakpoint
CREATE INDEX `system_events_user_idx` ON `system_events` (`user_id`);--> statement-breakpoint
CREATE TABLE `vehicle_brands` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`name` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT "vehicle_brands_type_valid" CHECK("vehicle_brands"."type" in ('car', 'motorcycle')),
	CONSTRAINT "vehicle_brands_name_length" CHECK(length(trim("vehicle_brands"."name")) between 1 and 40)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `vehicle_brands_name_key` ON `vehicle_brands` (`type`,lower("name"));--> statement-breakpoint
CREATE TABLE `vehicle_models` (
	`id` text PRIMARY KEY NOT NULL,
	`brand_id` text NOT NULL,
	`name` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`brand_id`) REFERENCES `vehicle_brands`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "vehicle_models_name_length" CHECK(length(trim("vehicle_models"."name")) between 1 and 60)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `vehicle_models_name_key` ON `vehicle_models` (`brand_id`,lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX `vehicle_models_id_brand_key` ON `vehicle_models` (`id`,`brand_id`);--> statement-breakpoint
CREATE TABLE `vehicle_variants` (
	`id` text PRIMARY KEY NOT NULL,
	`model_id` text NOT NULL,
	`name` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`model_id`) REFERENCES `vehicle_models`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "vehicle_variants_name_length" CHECK(length(trim("vehicle_variants"."name")) between 1 and 60)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `vehicle_variants_name_key` ON `vehicle_variants` (`model_id`,lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX `vehicle_variants_id_model_key` ON `vehicle_variants` (`id`,`model_id`);--> statement-breakpoint
CREATE TRIGGER `users_suspended` AFTER UPDATE OF `status` ON `users`
WHEN NEW.`status` = 'suspended'
BEGIN
  DELETE FROM `sessions` WHERE `user_id` = NEW.`id`;
  DELETE FROM `email_tokens` WHERE `user_id` = NEW.`id`;
END;

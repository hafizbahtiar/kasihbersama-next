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
CREATE INDEX `authenticators_user_idx` ON `authenticators` (`user_id`);--> statement-breakpoint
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
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "email_tokens_purpose_valid" CHECK("email_tokens"."purpose" in ('verify_email', 'reset_password'))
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
	CONSTRAINT "users_email_lowercase" CHECK("users"."email" = lower("users"."email")),
	CONSTRAINT "users_display_name_length" CHECK(length("users"."display_name") <= 120),
	CONSTRAINT "users_status_valid" CHECK("users"."status" in ('active', 'suspended')),
	CONSTRAINT "users_platform_role_valid" CHECK("users"."platform_role" in ('super_admin'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_key` ON `users` (`email`);--> statement-breakpoint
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
	FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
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
	PRIMARY KEY(`circle_id`, `user_id`),
	FOREIGN KEY (`circle_id`) REFERENCES `circles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "circle_members_role_valid" CHECK("circle_members"."role" in ('owner', 'admin', 'caregiver', 'viewer'))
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
CREATE TABLE `tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`circle_id` text NOT NULL,
	`person_id` text NOT NULL,
	`title` text NOT NULL,
	`due_on` text,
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
	CONSTRAINT "tasks_due_on_date" CHECK("tasks"."due_on" is null or "tasks"."due_on" is date("tasks"."due_on"))
);
--> statement-breakpoint
CREATE INDEX `tasks_circle_idx` ON `tasks` (`circle_id`,`completed_at`);--> statement-breakpoint
CREATE INDEX `tasks_person_idx` ON `tasks` (`person_id`);--> statement-breakpoint
CREATE INDEX `tasks_assignee_idx` ON `tasks` (`circle_id`,`assignee_id`);--> statement-breakpoint
CREATE TRIGGER `users_suspended` AFTER UPDATE OF `status` ON `users`
WHEN NEW.`status` = 'suspended'
BEGIN
  DELETE FROM `sessions` WHERE `user_id` = NEW.`id`;
END;

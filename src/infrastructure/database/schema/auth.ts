import { sql } from "drizzle-orm"
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core"

import { createdAt, id, timestamp } from "./columns.ts"

export const users = sqliteTable(
  "users",
  {
    id: id(),
    /** Stored trimmed and in lower case. */
    email: text().notNull(),
    displayName: text().notNull(),
    emailVerifiedAt: timestamp(),
    /**
     * Suspending someone deletes their sessions, so lifting it revives none. A
     * trigger does it (Drizzle cannot declare one): see the end of 0000_init.
     */
    status: text({ enum: ["active", "suspended"] })
      .notNull()
      .default("active"),
    /** Runs the platform. Gives no access to what is inside a circle. */
    platformRole: text({ enum: ["super_admin"] }),
    createdAt: createdAt(),
    /** Their picture in the bucket, at `avatars/<id>`. */
    avatarId: text(),
  },
  (t) => [
    uniqueIndex("users_email_key").on(t.email),
    uniqueIndex("users_avatar_id_key").on(t.avatarId),
    check("users_email_lowercase", sql`${t.email} = lower(${t.email})`),
    check("users_display_name_length", sql`length(${t.displayName}) <= 120`),
    check("users_status_valid", sql`${t.status} in ('active', 'suspended')`),
    check(
      "users_platform_role_valid",
      sql`${t.platformRole} in ('super_admin')`
    ),
  ]
)

/**
 * Apart from `users`, so reading a user can never return the hash. Someone who
 * only uses Google or a passkey has no row here.
 */
export const userCredentials = sqliteTable("user_credentials", {
  userId: text()
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  passwordHash: text().notNull(),
})

/**
 * The apps on someone's phones that make codes for the second step. Super admins
 * must have one, everyone else may, and any one of them is enough to log in.
 */
export const authenticators = sqliteTable(
  "authenticators",
  {
    id: id(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Chosen by the person, to tell their devices apart. */
    name: text().notNull(),
    /** AES-256-GCM, bound to `user_id`. The key is not in the database. */
    sealedSecret: text().notNull(),
    /** The 30-second step of the last code used, so no code works twice. */
    lastStep: integer().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("authenticators_name_key").on(t.userId, sql`lower(${t.name})`),
    check(
      "authenticators_name_length",
      sql`length(${t.name}) between 1 and 40`
    ),
  ]
)

/** For when every phone is lost. One set per person, deleted as they are used. */
export const backupCodes = sqliteTable(
  "backup_codes",
  {
    /** SHA-256: enough, because the codes are 80 random bits. */
    codeHash: text().primaryKey(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (t) => [index("backup_codes_user_idx").on(t.userId)]
)

/** One login on one browser or phone. Deleting it kills all its tokens. */
export const sessions = sqliteTable(
  "sessions",
  {
    id: id(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    client: text({ enum: ["web", "mobile"] }).notNull(),
    /** Empty until the second step. Whoever needs one is not signed in before it. */
    secondStepAt: timestamp(),
    /** The latest it can last, however often its tokens are renewed. */
    expiresAt: timestamp().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("sessions_user_idx").on(t.userId),
    check("sessions_client_valid", sql`${t.client} in ('web', 'mobile')`),
  ]
)

/**
 * What a client shows to prove its session: a browser has one `cookie`, a phone
 * a short `access` token and a `refresh` token to renew it.
 */
export const sessionTokens = sqliteTable(
  "session_tokens",
  {
    /** SHA-256 of the token, so a leaked table signs nobody in. */
    tokenHash: text().primaryKey(),
    sessionId: text()
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    kind: text({ enum: ["cookie", "access", "refresh"] }).notNull(),
    expiresAt: timestamp().notNull(),
    /**
     * When a refresh token was exchanged. The row stays: seeing the token again
     * means it was stolen, and the whole session must be deleted.
     */
    usedAt: timestamp(),
  },
  (t) => [
    index("session_tokens_session_idx").on(t.sessionId),
    check(
      "session_tokens_kind_valid",
      sql`${t.kind} in ('cookie', 'access', 'refresh')`
    ),
  ]
)

/**
 * A Google or Apple login. `subject` is the provider's own id for the person:
 * their email can change, or be given to someone else.
 */
export const linkedAccounts = sqliteTable(
  "linked_accounts",
  {
    provider: text({ enum: ["google", "apple"] }).notNull(),
    subject: text().notNull(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.provider, t.subject] }),
    uniqueIndex("linked_accounts_user_provider_key").on(t.userId, t.provider),
    check(
      "linked_accounts_provider_valid",
      sql`${t.provider} in ('google', 'apple')`
    ),
  ]
)

export const passkeys = sqliteTable(
  "passkeys",
  {
    /** Both base64url, as WebAuthn libraries give them. */
    credentialId: text().primaryKey(),
    publicKey: text().notNull(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Named by the person, to tell their devices apart. */
    name: text().notNull(),
    signCount: integer().notNull().default(0),
    transports: text({ mode: "json" }).$type<string[]>().notNull(),
    createdAt: createdAt(),
    lastUsedAt: timestamp(),
  },
  (t) => [
    index("passkeys_user_idx").on(t.userId),
    check("passkeys_name_length", sql`length(${t.name}) <= 60`),
    check("passkeys_transports_json", sql`json_valid(${t.transports})`),
  ]
)

/**
 * A Google or passkey login that has started and not finished. Deleted when it
 * finishes, so an answer cannot be replayed.
 */
export const loginChallenges = sqliteTable(
  "login_challenges",
  {
    /** SHA-256 of the OAuth `state` or the WebAuthn challenge. */
    challengeHash: text().primaryKey(),
    purpose: text({
      enum: ["oauth", "passkey_login", "passkey_register"],
    }).notNull(),
    /** Empty when signing in: nobody is known yet. */
    userId: text().references(() => users.id, { onDelete: "cascade" }),
    /** What the second half needs, such as the PKCE verifier and nonce. */
    data: text({ mode: "json" }).$type<Record<string, string>>().notNull(),
    expiresAt: timestamp().notNull(),
  },
  (t) => [
    index("login_challenges_user_idx").on(t.userId),
    index("login_challenges_expires_idx").on(t.expiresAt),
    check(
      "login_challenges_purpose_valid",
      sql`${t.purpose} in ('oauth', 'passkey_login', 'passkey_register')`
    ),
    check("login_challenges_data_json", sql`json_valid(${t.data})`),
  ]
)

/** Links sent by email. Using one deletes all of its kind for that person. */
export const emailTokens = sqliteTable(
  "email_tokens",
  {
    tokenHash: text().primaryKey(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    purpose: text({
      enum: ["verify_email", "reset_password", "change_email"],
    }).notNull(),
    expiresAt: timestamp().notNull(),
    /** For `change_email`: the address the link was sent to. */
    newEmail: text(),
  },
  (t) => [
    // Not unique: a stranger asking for a link must not kill the owner's.
    index("email_tokens_user_purpose_idx").on(t.userId, t.purpose),
    check(
      "email_tokens_purpose_valid",
      sql`${t.purpose} in ('verify_email', 'reset_password', 'change_email')`
    ),
    check(
      "email_tokens_new_email",
      sql`(${t.purpose} = 'change_email') = (${t.newEmail} is not null)
        and ${t.newEmail} is lower(${t.newEmail})`
    ),
  ]
)

/** Request counts per action and per account or network. */
export const rateLimits = sqliteTable(
  "rate_limits",
  {
    key: text().primaryKey(),
    count: integer().notNull(),
    resetsAt: timestamp().notNull(),
  },
  (t) => [index("rate_limits_resets_idx").on(t.resetsAt)]
)

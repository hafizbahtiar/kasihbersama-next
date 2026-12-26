import { sql } from "drizzle-orm"
import {
  check,
  foreignKey,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  unique,
  uniqueIndex,
} from "drizzle-orm/sqlite-core"

import { users } from "./auth.ts"
import { ICON_NAMES, createdAt, id, isOneOf, timestamp } from "./columns.ts"

const ROLES = ["owner", "admin", "caregiver", "viewer"]

/**
 * A circle is the tenant. Every table holding family data carries `circle_id`,
 * and points at another tenant table through (id, circle_id), so the database
 * itself refuses a link between two circles.
 */
export const circles = sqliteTable(
  "circles",
  {
    id: id(),
    name: text().notNull(),
    createdAt: createdAt(),
    deletedAt: timestamp(),
  },
  (t) => [
    check(
      "circles_name_length",
      sql`length(trim(${t.name})) between 1 and 120`
    ),
  ]
)

export const CIRCLE_COLORS = [
  "teal",
  "blue",
  "violet",
  "pink",
  "red",
  "orange",
  "lime",
  "cyan",
] as const

export const circleMembers = sqliteTable(
  "circle_members",
  {
    circleId: text()
      .notNull()
      .references(() => circles.id, { onDelete: "cascade" }),
    /** No cascade: an account is only deleted after it leaves its circles, or
     * a circle could lose its owner. */
    userId: text()
      .notNull()
      .references(() => users.id),
    role: text({ enum: ["owner", "admin", "caregiver", "viewer"] }).notNull(),
    joinedAt: createdAt(),
    /** Where this person put the circle in their own list. Null goes last. */
    position: integer(),
    /** What this person marks the circle with. Null until they pick one. */
    color: text({ enum: CIRCLE_COLORS }),
    /** Likewise. */
    icon: text({ enum: ICON_NAMES }),
  },
  (t) => [
    primaryKey({ columns: [t.circleId, t.userId] }),
    index("circle_members_user_idx").on(t.userId),
    // At most one owner. The circle feature never removes the last one.
    uniqueIndex("circle_members_owner_key")
      .on(t.circleId)
      .where(sql`${t.role} = 'owner'`),
    check("circle_members_role_valid", isOneOf(t.role, ROLES)),
    check("circle_members_icon_valid", isOneOf(t.icon, ICON_NAMES)),
    check(
      "circle_members_color_valid",
      sql`${t.color} in ('teal', 'blue', 'violet', 'pink', 'red', 'orange', 'lime', 'cyan')`
    ),
  ]
)

/**
 * Waits for whoever owns `email`. It needs no secret link: only an account that
 * confirmed that address can accept. Deleted once answered or taken back.
 */
export const circleInvitations = sqliteTable(
  "circle_invitations",
  {
    id: id(),
    circleId: text()
      .notNull()
      .references(() => circles.id, { onDelete: "cascade" }),
    email: text().notNull(),
    /** Never `owner`: that only changes hands between members. */
    role: text({ enum: ["admin", "caregiver", "viewer"] }).notNull(),
    invitedBy: text().references(() => users.id, { onDelete: "set null" }),
    expiresAt: timestamp().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("circle_invitations_circle_email_key").on(t.circleId, t.email),
    index("circle_invitations_email_idx").on(t.email),
    index("circle_invitations_invited_by_idx").on(t.invitedBy),
    check(
      "circle_invitations_email_lowercase",
      sql`${t.email} = lower(${t.email})`
    ),
    check(
      "circle_invitations_role_valid",
      sql`${t.role} in ('admin', 'caregiver', 'viewer')`
    ),
  ]
)

const CIRCLE_ACTIONS = [
  "created",
  "renamed",
  "deleted",
  "invited",
  "invitation_revoked",
  "invitation_declined",
  "joined",
  "role_changed",
  "removed",
  "left",
  "ownership_transferred",
  "person_added",
  "person_updated",
  "person_removed",
  "task_added",
  "task_updated",
  "task_taken",
  "task_completed",
  "task_reopened",
  "task_removed",
  "event_added",
  "event_updated",
  "event_removed",
  "receipt_added",
  "receipt_updated",
  "receipt_removed",
] as const

/** Who changed what in a circle. Only ever added to. */
export const circleEvents = sqliteTable(
  "circle_events",
  {
    id: id(),
    circleId: text()
      .notNull()
      .references(() => circles.id, { onDelete: "cascade" }),
    actorId: text().references(() => users.id, { onDelete: "set null" }),
    action: text({ enum: CIRCLE_ACTIONS }).notNull(),
    /** The name or email it was about, as it was then. */
    subject: text().notNull(),
    fromRole: text(),
    toRole: text(),
    createdAt: createdAt(),
  },
  (t) => [
    index("circle_events_circle_idx").on(t.circleId, t.createdAt),
    index("circle_events_actor_idx").on(t.actorId),
    check("circle_events_action_valid", isOneOf(t.action, CIRCLE_ACTIONS)),
    check("circle_events_from_role_valid", isOneOf(t.fromRole, ROLES)),
    check("circle_events_to_role_valid", isOneOf(t.toRole, ROLES)),
  ]
)

/** Someone being cared for. They may have no account of their own. */
export const persons = sqliteTable(
  "persons",
  {
    id: id(),
    circleId: text()
      .notNull()
      .references(() => circles.id, { onDelete: "cascade" }),
    fullName: text().notNull(),
    /** Their own account, which must be a member. Clear it before they leave. */
    linkedUserId: text(),
    createdAt: createdAt(),
    deletedAt: timestamp(),
  },
  (t) => [
    // What tenant tables reference: see the note on circles.
    unique("persons_id_circle_key").on(t.id, t.circleId),
    uniqueIndex("persons_circle_linked_user_key").on(
      t.circleId,
      t.linkedUserId
    ),
    foreignKey({
      columns: [t.circleId, t.linkedUserId],
      foreignColumns: [circleMembers.circleId, circleMembers.userId],
    }),
    check(
      "persons_full_name_length",
      sql`length(trim(${t.fullName})) between 1 and 160`
    ),
  ]
)

/**
 * A circle's own keys for outside services (bring your own key). They have to
 * be readable again to be used, so they are encrypted, not hashed.
 */
export const providerKeys = sqliteTable(
  "provider_keys",
  {
    id: id(),
    circleId: text()
      .notNull()
      .references(() => circles.id, { onDelete: "cascade" }),
    /** Which service, such as `anthropic`. Not a fixed list. */
    provider: text().notNull(),
    name: text().notNull(),
    /**
     * AES-256-GCM as base64(iv + ciphertext). Bind `circle_id` and `id` as
     * additional data, so a value copied to another row does not decrypt.
     */
    encryptedKey: text().notNull(),
    /** Which master key encrypted it, so that key can be replaced. */
    masterKeyVersion: integer().notNull(),
    /** The last characters, the only part a screen may show. */
    hint: text().notNull(),
    createdBy: text().references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    lastUsedAt: timestamp(),
  },
  (t) => [
    uniqueIndex("provider_keys_name_key").on(t.circleId, t.provider, t.name),
    index("provider_keys_created_by_idx").on(t.createdBy),
    check("provider_keys_name_length", sql`length(${t.name}) <= 60`),
    check("provider_keys_hint_length", sql`length(${t.hint}) <= 4`),
  ]
)

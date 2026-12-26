import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import {
  authenticators,
  businessCustomers,
  businessSales,
  calendarEvents,
  circleEvents,
  circleInvitations,
  circleMembers,
  circles,
  fileErasures,
  passkeys,
  personalEvents,
  personalTasks,
  persons,
  tasks,
  users,
  vehicles,
  vehicleServices,
} from "../../../infrastructure/database/schema/index.ts"
import type { FileErasure } from "../types/account.ts"
import type { AccountRepository } from "./account-repository.ts"

export class D1AccountRepository implements AccountRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async listOwned(userId: string) {
    const rows = await this.db
      .select({
        id: circles.id,
        name: circles.name,
        members: sql<number>`(select count(*) from circle_members m where m.circle_id = ${circles.id})`,
      })
      .from(circles)
      .where(and(this.isOwnedBy(userId), isNull(circles.deletedAt)))
    const pick = (isShared: boolean) =>
      rows
        .filter(({ members }) => members > 1 === isShared)
        .map(({ id, name }) => ({ id, name }))
    return { shared: pick(true), alone: pick(false) }
  }

  async erase(userId: string) {
    // Still true after each step, until the last one removes the account.
    const mayGo = sql`exists (
      select 1 from users u where u.id = ${userId} and u.platform_role is null
    ) and not exists (
      select 1 from circle_members o join circles c on c.id = o.circle_id
      where o.user_id = ${userId} and o.role = 'owner' and c.deleted_at is null
        and exists (
          select 1 from circle_members m
          where m.circle_id = c.id and m.user_id <> o.user_id
        )
    )`
    const results = await this.db.batch([
      // First, while their picture and circles are still known.
      this.db.insert(fileErasures).select(sql`
        select 'user', u.id, ${Date.now()} from users u
          where u.id = ${userId} and ${mayGo}
        union all
        select 'avatar', u.avatar_id, ${Date.now()} from users u
          where u.id = ${userId} and u.avatar_id is not null and ${mayGo}
        union all
        select 'circle', o.circle_id, ${Date.now()} from circle_members o
          where o.user_id = ${userId} and o.role = 'owner' and ${mayGo}
      `),
      // The family sees that someone left. Without a name: that goes too.
      this.db.insert(circleEvents).select(
        this.db
          .select({
            id: sql<string>`lower(hex(randomblob(16)))`.as("id"),
            circleId: circleMembers.circleId,
            actorId: sql<string | null>`null`.as("actor_id"),
            action: sql<"left">`'left'`.as("action"),
            subject: sql<string>`'Akaun yang sudah dipadam'`.as("subject"),
            fromRole: circleMembers.role,
            toRole: sql<null>`null`.as("to_role"),
            createdAt: sql<Date>`${Date.now()}`.as("created_at"),
          })
          .from(circleMembers)
          .innerJoin(circles, eq(circles.id, circleMembers.circleId))
          .where(
            and(
              eq(circleMembers.userId, userId),
              isNull(circles.deletedAt),
              mayGo
            )
          )
      ),
      this.db.delete(circles).where(and(this.isOwnedBy(userId), mayGo)),
      this.db
        .delete(circleInvitations)
        .where(
          and(
            or(
              eq(circleInvitations.invitedBy, userId),
              sql`${circleInvitations.email} = (select u.email from users u where u.id = ${userId})`
            ),
            mayGo
          )
        ),
      this.db
        .update(tasks)
        .set({ assigneeId: null })
        .where(and(eq(tasks.assigneeId, userId), mayGo)),
      this.db
        .update(persons)
        .set({ linkedUserId: null })
        .where(and(eq(persons.linkedUserId, userId), mayGo)),
      this.db
        .delete(circleMembers)
        .where(and(eq(circleMembers.userId, userId), mayGo)),
      // Everything that is only theirs cascades from here.
      this.db
        .delete(users)
        .where(and(eq(users.id, userId), mayGo))
        .returning({ id: users.id }),
    ])
    return results[7].length > 0
  }

  async listFiles() {
    return this.db
      .select({ kind: fileErasures.kind, subjectId: fileErasures.subjectId })
      .from(fileErasures)
      .orderBy(fileErasures.createdAt)
      .limit(100)
  }

  async forgetFiles({ kind, subjectId }: FileErasure) {
    await this.db
      .delete(fileErasures)
      .where(
        and(eq(fileErasures.kind, kind), eq(fileErasures.subjectId, subjectId))
      )
  }

  async read(userId: string) {
    const { db } = this
    // Not circles they left: what is in those is no longer theirs to see.
    const open = db
      .select({ id: circleMembers.circleId })
      .from(circleMembers)
      .innerJoin(circles, eq(circles.id, circleMembers.circleId))
      .where(and(eq(circleMembers.userId, userId), isNull(circles.deletedAt)))
    const [
      [account],
      joined,
      keys,
      apps,
      services,
      ownTasks,
      ownEvents,
      sharedTasks,
      sharedEvents,
      sales,
      customers,
    ] = await db.batch([
      db
        .select({ registeredAt: users.createdAt })
        .from(users)
        .where(eq(users.id, userId)),
      db
        .select({
          name: circles.name,
          role: circleMembers.role,
          joinedAt: circleMembers.joinedAt,
        })
        .from(circleMembers)
        .innerJoin(circles, eq(circles.id, circleMembers.circleId))
        .where(
          and(eq(circleMembers.userId, userId), isNull(circles.deletedAt))
        ),
      db
        .select({ name: passkeys.name })
        .from(passkeys)
        .where(eq(passkeys.userId, userId)),
      db
        .select({ name: authenticators.name })
        .from(authenticators)
        .where(eq(authenticators.userId, userId)),
      db
        .select({ service: vehicleServices })
        .from(vehicleServices)
        .innerJoin(vehicles, eq(vehicles.id, vehicleServices.vehicleId))
        .where(eq(vehicles.ownerId, userId))
        .orderBy(desc(vehicleServices.servicedOn)),
      db
        .select()
        .from(personalTasks)
        .where(eq(personalTasks.ownerId, userId))
        .orderBy(desc(personalTasks.createdAt)),
      db
        .select()
        .from(personalEvents)
        .where(eq(personalEvents.ownerId, userId))
        .orderBy(desc(personalEvents.day)),
      db
        .select({ task: tasks, circle: circles.name })
        .from(tasks)
        .innerJoin(circles, eq(circles.id, tasks.circleId))
        .where(
          and(
            or(eq(tasks.createdBy, userId), eq(tasks.completedBy, userId)),
            inArray(tasks.circleId, open)
          )
        )
        .orderBy(desc(tasks.createdAt)),
      db
        .select({ event: calendarEvents, circle: circles.name })
        .from(calendarEvents)
        .innerJoin(circles, eq(circles.id, calendarEvents.circleId))
        .where(
          and(
            eq(calendarEvents.createdBy, userId),
            inArray(calendarEvents.circleId, open)
          )
        )
        .orderBy(desc(calendarEvents.day)),
      db
        .select()
        .from(businessSales)
        .where(eq(businessSales.ownerId, userId))
        .orderBy(desc(businessSales.soldOn)),
      db
        .select()
        .from(businessCustomers)
        .where(eq(businessCustomers.ownerId, userId))
        .orderBy(businessCustomers.name),
    ])
    return {
      registeredAt: account.registeredAt,
      circles: joined,
      passkeys: keys.map(({ name }) => name),
      authenticators: apps.map(({ name }) => name),
      services: services.map(({ service }) => service),
      tasks: [
        ...ownTasks.map((task) => ({ ...task, circle: null })),
        ...sharedTasks.map(({ task, circle }) => ({ ...task, circle })),
      ],
      events: [
        ...ownEvents.map((event) => ({ ...event, circle: null })),
        ...sharedEvents.map(({ event, circle }) => ({ ...event, circle })),
      ],
      sales,
      customers,
    }
  }

  private isOwnedBy(userId: string) {
    return sql`exists (select 1 from circle_members o where o.circle_id = ${circles.id} and o.user_id = ${userId} and o.role = 'owner')`
  }
}

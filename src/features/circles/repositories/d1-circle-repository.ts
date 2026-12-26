import { and, asc, desc, eq, gt, isNull, lte, sql, type SQL } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { saveOnce } from "../../../infrastructure/database/save-once.ts"
import {
  circleEvents,
  circleInvitations,
  circleMembers,
  circles,
  fileErasures,
  persons,
  tasks,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import type { IconName } from "../../../shared/lib/icon-names.ts"
import type { CircleColor, CircleRole } from "../types/circle.ts"
import type { CircleRepository, MemberRef } from "./circle-repository.ts"
import { holds, recordChange } from "./record-change.ts"

export class D1CircleRepository implements CircleRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async listForUser(userId: string) {
    return this.db
      .select({
        id: circles.id,
        name: circles.name,
        role: circleMembers.role,
        color: circleMembers.color,
        icon: circleMembers.icon,
        memberCount: sql<number>`(
          select count(*) from circle_members m where m.circle_id = ${circles.id}
        )`,
      })
      .from(circleMembers)
      .innerJoin(circles, eq(circles.id, circleMembers.circleId))
      .where(and(eq(circleMembers.userId, userId), isNull(circles.deletedAt)))
      .orderBy(
        sql`${circleMembers.position} is null`,
        asc(circleMembers.position),
        asc(circles.name)
      )
  }

  async reorder(userId: string, circleIds: string[]) {
    await this.db
      .update(circleMembers)
      .set({
        position: sql`(
          select key from json_each(${JSON.stringify(circleIds)})
          where value = ${circleMembers.circleId}
        )`,
      })
      .where(eq(circleMembers.userId, userId))
  }

  async setMark(
    userId: string,
    circleId: string,
    mark: { color: CircleColor } | { icon: IconName }
  ) {
    await this.db
      .update(circleMembers)
      .set(mark)
      .where(
        and(
          eq(circleMembers.userId, userId),
          eq(circleMembers.circleId, circleId)
        )
      )
  }

  async findForUser(circleId: string, userId: string) {
    return this.db
      .select({
        id: circles.id,
        name: circles.name,
        role: circleMembers.role,
      })
      .from(circleMembers)
      .innerJoin(circles, eq(circles.id, circleMembers.circleId))
      .where(
        and(
          eq(circleMembers.circleId, circleId),
          eq(circleMembers.userId, userId),
          isNull(circles.deletedAt)
        )
      )
      .get()
  }

  async listMembers(circleId: string) {
    return this.db
      .select({
        userId: users.id,
        displayName: users.displayName,
        avatarId: users.avatarId,
        email: users.email,
        role: circleMembers.role,
        joinedAt: circleMembers.joinedAt,
      })
      .from(circleMembers)
      .innerJoin(users, eq(users.id, circleMembers.userId))
      .where(eq(circleMembers.circleId, circleId))
      .orderBy(asc(circleMembers.joinedAt))
  }

  async listInvitations(circleId: string) {
    return this.db
      .select({
        id: circleInvitations.id,
        email: circleInvitations.email,
        role: circleInvitations.role,
        expiresAt: circleInvitations.expiresAt,
      })
      .from(circleInvitations)
      .where(
        and(
          eq(circleInvitations.circleId, circleId),
          gt(circleInvitations.expiresAt, new Date())
        )
      )
      .orderBy(desc(circleInvitations.createdAt))
  }

  async listEvents(circleId: string) {
    const isWork = sql`(${circleEvents.action} glob 'task_*'
      or ${circleEvents.action} glob 'event_*'
      or ${circleEvents.action} glob 'receipt_*')`
    const latest = (kind: SQL) =>
      this.db
        .select({
          id: circleEvents.id,
          actorName: users.displayName,
          action: circleEvents.action,
          subject: circleEvents.subject,
          fromRole: sql<CircleRole | null>`${circleEvents.fromRole}`,
          toRole: sql<CircleRole | null>`${circleEvents.toRole}`,
          createdAt: circleEvents.createdAt,
        })
        .from(circleEvents)
        .leftJoin(users, eq(users.id, circleEvents.actorId))
        .where(and(eq(circleEvents.circleId, circleId), kind))
        .orderBy(desc(circleEvents.createdAt))
        // shortcut: the latest 200 only, page them when a circle outgrows it.
        .limit(200)
    // Counted apart, so busy work cannot push a role change out of sight.
    const [workEvents, otherEvents] = await Promise.all([
      latest(isWork),
      latest(sql`not ${isWork}`),
    ])
    return [...workEvents, ...otherEvents].sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    )
  }

  async listInvitationsFor(email: string) {
    return this.db
      .select({
        id: circleInvitations.id,
        circleName: circles.name,
        invitedBy: users.email,
        role: circleInvitations.role,
        expiresAt: circleInvitations.expiresAt,
      })
      .from(circleInvitations)
      .innerJoin(circles, eq(circles.id, circleInvitations.circleId))
      .leftJoin(users, eq(users.id, circleInvitations.invitedBy))
      .where(
        and(
          eq(circleInvitations.email, email),
          gt(circleInvitations.expiresAt, new Date()),
          isNull(circles.deletedAt)
        )
      )
      .orderBy(desc(circleInvitations.createdAt))
  }

  async create(
    name: string,
    ownerId: string,
    maxCircles: number,
    id = crypto.randomUUID() as string
  ) {
    const now = Date.now()
    const isCreated = sql`exists (select 1 from circles c where c.id = ${id})`
    const isOwn = sql`exists (select 1 from circle_members m
      where m.circle_id = ${id} and m.user_id = ${ownerId})`
    return saveOnce(
      this.db,
      { table: circles, id, isOwn },
      async () => {
        const [created] = await this.db.batch([
          this.db
            .insert(circles)
            .select(
              sql`select ${id}, ${name}, ${now}, null where ${this.hasRoom(ownerId, maxCircles)}`
            )
            .returning({ id: circles.id }),
          this.db
            .insert(circleMembers)
            .select(
              sql`select ${id}, ${ownerId}, 'owner', ${now}, null, null, null where ${isCreated}`
            ),
          this.db
            .insert(circleEvents)
            .select(
              sql`select ${crypto.randomUUID()}, ${id}, ${ownerId}, 'created', ${name}, null, null, ${now} where ${isCreated}`
            ),
        ])
        return created[0]?.id
      },
      id
    )
  }

  async rename(actor: MemberRef, name: string) {
    return recordChange(
      this.db,
      {
        circleId: actor.circleId,
        actorId: actor.userId,
        action: "renamed",
        subject: name,
      },
      holds(actor),
      (recorded) => [
        this.db
          .update(circles)
          .set({ name })
          .where(and(eq(circles.id, actor.circleId), recorded)),
      ]
    )
  }

  async delete(actor: MemberRef) {
    const [, erased] = await this.db.batch([
      this.db.insert(fileErasures).select(sql`
        select 'circle', ${actor.circleId}, ${Date.now()} where ${holds(actor)}`),
      // Every table of a circle cascades from it, its history too.
      this.db
        .delete(circles)
        .where(and(eq(circles.id, actor.circleId), holds(actor)))
        .returning({ id: circles.id }),
    ])
    return erased.length > 0
  }

  async invite(
    actor: MemberRef,
    { email, role, expiresAt }: Parameters<CircleRepository["invite"]>[1]
  ) {
    const { circleId, userId: invitedBy } = actor
    await this.db
      .delete(circleInvitations)
      .where(
        and(
          eq(circleInvitations.circleId, circleId),
          lte(circleInvitations.expiresAt, new Date())
        )
      )
    return recordChange(
      this.db,
      {
        circleId,
        actorId: invitedBy,
        action: "invited",
        subject: email,
        toRole: role,
      },
      sql`${holds(actor)}
        and not exists (
          select 1 from circle_invitations i
          where i.circle_id = ${circleId} and i.email = ${email}
        )
        and not exists (
          select 1 from circle_members m join users u on u.id = m.user_id
          where m.circle_id = ${circleId} and u.email = ${email}
        )`,
      (recorded) => [
        this.db.insert(circleInvitations).select(sql`
          select ${crypto.randomUUID()}, ${circleId}, ${email}, ${role},
            ${invitedBy}, ${expiresAt.getTime()}, ${Date.now()}
          where ${recorded}`),
      ]
    )
  }

  async revokeInvitation(
    actor: MemberRef,
    { id, email, role }: Parameters<CircleRepository["revokeInvitation"]>[1]
  ) {
    return recordChange(
      this.db,
      {
        circleId: actor.circleId,
        actorId: actor.userId,
        action: "invitation_revoked",
        subject: email,
        fromRole: role,
      },
      sql`${holds(actor)} and exists (
        select 1 from circle_invitations i
        where i.id = ${id} and i.circle_id = ${actor.circleId}
      )`,
      (recorded) => [
        this.db
          .delete(circleInvitations)
          .where(and(eq(circleInvitations.id, id), recorded)),
      ]
    )
  }

  async acceptInvitation(
    id: string,
    user: Parameters<CircleRepository["acceptInvitation"]>[1],
    maxCircles: number
  ) {
    const invitation = await this.findReceived(id, user.email)
    if (!invitation) {
      return undefined
    }
    const { circleId, role } = invitation
    const isJoined = await recordChange(
      this.db,
      {
        circleId,
        actorId: user.id,
        action: "joined",
        subject: user.displayName,
        toRole: role,
      },
      sql`${this.isOpen(id, user.email, role)}
        and ${this.hasRoom(user.id, maxCircles)} and not exists (
        select 1 from circle_members m
        where m.circle_id = ${circleId} and m.user_id = ${user.id}
      )`,
      (recorded) => [
        this.db.insert(circleMembers).select(sql`
          select ${circleId}, ${user.id}, ${role}, ${Date.now()}, null, null, null
          where ${recorded}`),
        this.db
          .delete(circleInvitations)
          .where(and(eq(circleInvitations.id, id), recorded)),
      ]
    )
    return isJoined ? circleId : undefined
  }

  async declineInvitation(
    id: string,
    user: Parameters<CircleRepository["declineInvitation"]>[1]
  ) {
    const invitation = await this.findReceived(id, user.email)
    if (!invitation) {
      return false
    }
    return recordChange(
      this.db,
      {
        circleId: invitation.circleId,
        actorId: user.id,
        action: "invitation_declined",
        subject: user.email,
        fromRole: invitation.role,
      },
      this.isOpen(id, user.email, invitation.role),
      (recorded) => [
        this.db
          .delete(circleInvitations)
          .where(and(eq(circleInvitations.id, id), recorded)),
      ]
    )
  }

  async changeRole(
    actor: MemberRef,
    target: MemberRef,
    role: Parameters<CircleRepository["changeRole"]>[2]
  ) {
    return recordChange(
      this.db,
      {
        circleId: actor.circleId,
        actorId: actor.userId,
        action: "role_changed",
        subject: target.displayName,
        fromRole: target.role,
        toRole: role,
      },
      sql`${holds(actor)} and ${holds(target)}`,
      (recorded) => [
        this.withdrawInvitationsBy(target, recorded),
        // Viewers do no tasks: see `canDoTasks`.
        ...(role === "viewer" ? [this.releaseTasks(target, recorded)] : []),
        this.setRole(target, role, recorded),
      ]
    )
  }

  async removeMember(actor: MemberRef, target: MemberRef) {
    return recordChange(
      this.db,
      {
        circleId: actor.circleId,
        actorId: actor.userId,
        action: "removed",
        subject: target.displayName,
        fromRole: target.role,
      },
      sql`${holds(actor)} and ${holds(target)}`,
      (recorded) => this.dropMember(target, recorded)
    )
  }

  async leave(member: MemberRef) {
    return recordChange(
      this.db,
      {
        circleId: member.circleId,
        actorId: member.userId,
        action: "left",
        subject: member.displayName,
        fromRole: member.role,
      },
      holds(member),
      (recorded) => this.dropMember(member, recorded)
    )
  }

  async transferOwnership(owner: MemberRef, target: MemberRef) {
    return recordChange(
      this.db,
      {
        circleId: owner.circleId,
        actorId: owner.userId,
        action: "ownership_transferred",
        subject: target.displayName,
        fromRole: target.role,
        toRole: "owner",
      },
      sql`${holds(owner)} and ${holds(target)}`,
      // In this order: the database allows one owner at a time.
      (recorded) => [
        this.withdrawInvitationsBy(owner, recorded),
        this.setRole(owner, "admin", recorded),
        this.setRole(target, "owner", recorded),
      ]
    )
  }

  private async findReceived(id: string, email: string) {
    return this.db
      .select({
        circleId: circleInvitations.circleId,
        role: circleInvitations.role,
      })
      .from(circleInvitations)
      .where(
        and(eq(circleInvitations.id, id), eq(circleInvitations.email, email))
      )
      .get()
  }

  /** Counted inside the statement, so two requests at once cannot both pass. */
  private hasRoom(userId: string, maxCircles: number) {
    return sql`(
      select count(*) from circle_members m join circles c on c.id = m.circle_id
      where m.user_id = ${userId} and c.deleted_at is null
    ) < ${maxCircles}`
  }

  private isOpen(id: string, email: string, role: CircleRole) {
    return sql`exists (
      select 1 from circle_invitations i join circles c on c.id = i.circle_id
      where i.id = ${id} and i.email = ${email} and i.role = ${role}
        and i.expires_at > ${Date.now()} and c.deleted_at is null
    )`
  }

  private setRole(member: MemberRef, role: CircleRole, recorded: SQL) {
    return this.db
      .update(circleMembers)
      .set({ role })
      .where(
        and(
          eq(circleMembers.circleId, member.circleId),
          eq(circleMembers.userId, member.userId),
          recorded
        )
      )
  }

  /** Someone who loses their role must not leave open doors behind. */
  private withdrawInvitationsBy(member: MemberRef, recorded: SQL) {
    return this.db
      .delete(circleInvitations)
      .where(
        and(
          eq(circleInvitations.circleId, member.circleId),
          eq(circleInvitations.invitedBy, member.userId),
          recorded
        )
      )
  }

  /** Theirs become nobody's. Finished ones still say who finished them. */
  private releaseTasks(member: MemberRef, recorded: SQL) {
    return this.db
      .update(tasks)
      .set({ assigneeId: null })
      .where(
        and(
          eq(tasks.circleId, member.circleId),
          eq(tasks.assigneeId, member.userId),
          recorded
        )
      )
  }

  private dropMember(member: MemberRef, recorded: SQL) {
    return [
      this.withdrawInvitationsBy(member, recorded),
      this.releaseTasks(member, recorded),
      this.db
        .update(persons)
        .set({ linkedUserId: null })
        .where(
          and(
            eq(persons.circleId, member.circleId),
            eq(persons.linkedUserId, member.userId),
            recorded
          )
        ),
      this.db
        .delete(circleMembers)
        .where(
          and(
            eq(circleMembers.circleId, member.circleId),
            eq(circleMembers.userId, member.userId),
            recorded
          )
        ),
    ]
  }
}

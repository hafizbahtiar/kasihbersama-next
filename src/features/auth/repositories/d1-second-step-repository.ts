import { and, eq, inArray, lt, or, sql, type SQL } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import {
  authenticators,
  backupCodes,
  sessions,
  sessionTokens,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { MAX_AUTHENTICATORS } from "../types/second-step.ts"
import { liveCookie, owesSecondStep } from "./live-cookie.ts"
import type {
  NewAuthenticator,
  SecondStepRepository,
} from "./second-step-repository.ts"

export class D1SecondStepRepository implements SecondStepRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  findPending(tokenHash: string) {
    return this.db
      .select({ userId: users.id, email: users.email })
      .from(sessionTokens)
      .innerJoin(sessions, eq(sessions.id, sessionTokens.sessionId))
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(liveCookie(tokenHash), owesSecondStep))
      .get()
  }

  listAuthenticators(userId: string) {
    return this.db
      .select({
        id: authenticators.id,
        name: authenticators.name,
        createdAt: authenticators.createdAt,
        sealedSecret: authenticators.sealedSecret,
      })
      .from(authenticators)
      .where(eq(authenticators.userId, userId))
      .orderBy(authenticators.createdAt)
      .all()
  }

  countBackupCodes(userId: string) {
    return this.db.$count(backupCodes, eq(backupCodes.userId, userId))
  }

  async createFirstAuthenticator(
    authenticator: NewAuthenticator,
    backupCodeHashes: string[]
  ) {
    const id = crypto.randomUUID()
    const isCreated = sql`exists (select 1 from ${authenticators} where ${authenticators.id} = ${id})`
    const [created] = await this.db.batch([
      this.insertAuthenticator(id, authenticator, sql`= 0`),
      // Any left behind when support removed the apps by hand.
      this.db
        .delete(backupCodes)
        .where(and(eq(backupCodes.userId, authenticator.userId), isCreated)),
      this.insertBackupCodes(authenticator.userId, backupCodeHashes, isCreated),
    ])
    return created.length > 0
  }

  async createAnotherAuthenticator(authenticator: NewAuthenticator) {
    const created = await this.insertAuthenticator(
      crypto.randomUUID(),
      authenticator,
      sql`between 1 and ${MAX_AUTHENTICATORS - 1}`
    )
    return created.length > 0
  }

  async renameAuthenticator(userId: string, id: string, name: string) {
    const renamed = await this.db
      .update(authenticators)
      .set({ name })
      .where(
        and(
          eq(authenticators.id, id),
          eq(authenticators.userId, userId),
          sql`not exists (
            select 1 from authenticators other where other.user_id = ${userId}
              and other.id <> ${id} and lower(other.name) = lower(${name})
          )`
        )
      )
      .returning({ id: authenticators.id })
    return renamed.length > 0
  }

  async deleteAuthenticator(userId: string, id: string) {
    const [deleted] = await this.db.batch([
      this.db
        .delete(authenticators)
        .where(
          and(
            eq(authenticators.id, id),
            eq(authenticators.userId, userId),
            or(
              sql`${this.countOf(userId)} > 1`,
              sql`exists (select 1 from ${users} where ${users.id} = ${userId} and ${users.platformRole} is null)`
            )
          )
        )
        .returning({ id: authenticators.id }),
      this.db
        .delete(backupCodes)
        .where(
          and(eq(backupCodes.userId, userId), sql`${this.countOf(userId)} = 0`)
        ),
    ])
    return deleted.length > 0
  }

  async replaceBackupCodes(userId: string, codeHashes: string[]) {
    const isOn = sql`${this.countOf(userId)} > 0`
    const [, created] = await this.db.batch([
      this.db
        .delete(backupCodes)
        .where(and(eq(backupCodes.userId, userId), isOn)),
      this.insertBackupCodes(userId, codeHashes, isOn),
    ])
    return created.length > 0
  }

  async spendStep(authenticatorId: string, step: number) {
    const spent = await this.db
      .update(authenticators)
      .set({ lastStep: step })
      .where(
        and(
          eq(authenticators.id, authenticatorId),
          lt(authenticators.lastStep, step)
        )
      )
      .returning({ id: authenticators.id })
    return spent.length > 0
  }

  async spendBackupCode(userId: string, codeHash: string) {
    const spent = await this.db
      .delete(backupCodes)
      .where(
        and(eq(backupCodes.userId, userId), eq(backupCodes.codeHash, codeHash))
      )
      .returning({ userId: backupCodes.userId })
    return spent.length > 0
  }

  /** Counted inside the statement, so two requests at once cannot both pass. */
  private countOf(userId: string) {
    return sql`(select count(*) from ${authenticators} where ${authenticators.userId} = ${userId})`
  }

  private insertAuthenticator(
    id: string,
    { userId, name, sealedSecret, lastStep }: NewAuthenticator,
    allowedCount: SQL
  ) {
    // In the order of the table's columns.
    return (
      this.db
        .insert(authenticators)
        .select(
          sql`select ${id}, ${userId}, ${name}, ${sealedSecret}, ${lastStep}, ${Date.now()} where ${this.countOf(userId)} ${allowedCount}`
        )
        // The same name twice at once.
        .onConflictDoNothing()
        .returning({ id: authenticators.id })
    )
  }

  private insertBackupCodes(userId: string, codeHashes: string[], when: SQL) {
    return this.db
      .insert(backupCodes)
      .select(
        sql`select value, ${userId} from json_each(${JSON.stringify(codeHashes)}) where ${when}`
      )
      .returning({ userId: backupCodes.userId })
  }

  async passSession(
    oldTokenHash: string,
    { tokenHash, expiresAt }: { tokenHash: string; expiresAt: Date }
  ) {
    const now = new Date()
    const [, passed] = await this.db.batch([
      this.db
        .update(sessions)
        .set({ secondStepAt: now, expiresAt })
        .where(
          inArray(
            sessions.id,
            this.db
              .select({ id: sessionTokens.sessionId })
              .from(sessionTokens)
              .where(eq(sessionTokens.tokenHash, oldTokenHash))
          )
        ),
      this.db
        .update(sessionTokens)
        .set({ tokenHash, expiresAt })
        .where(eq(sessionTokens.tokenHash, oldTokenHash))
        .returning({ sessionId: sessionTokens.sessionId }),
    ])
    return passed.length > 0
  }
}

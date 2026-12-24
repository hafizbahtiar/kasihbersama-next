import { and, eq, gt, inArray, lt, not, notInArray, sql } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import {
  emailTokens,
  sessions,
  sessionTokens,
  userCredentials,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import type { AuthUser, EmailTokenPurpose } from "../types/auth.ts"
import type { Account, AuthRepository } from "./auth-repository.ts"
import { hasAuthenticator, liveCookie, owesSecondStep } from "./live-cookie.ts"

const userColumns = {
  id: users.id,
  email: users.email,
  displayName: users.displayName,
  platformRole: users.platformRole,
}

const toAuthUser = (row: {
  id: string
  email: string
  displayName: string
  platformRole: string | null
}): AuthUser => ({
  id: row.id,
  email: row.email,
  displayName: row.displayName,
  isSuperAdmin: row.platformRole === "super_admin",
})

/** D1 runs a batch as one transaction, so each batch below is all or nothing. */
export class D1AuthRepository implements AuthRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async findAccount(email: string): Promise<Account | undefined> {
    const row = await this.db
      .select({
        ...userColumns,
        status: users.status,
        emailVerifiedAt: users.emailVerifiedAt,
        passwordHash: userCredentials.passwordHash,
        hasAuthenticator,
      })
      .from(users)
      .leftJoin(userCredentials, eq(userCredentials.userId, users.id))
      .where(eq(users.email, email))
      .get()
    return (
      row && {
        ...toAuthUser(row),
        isEmailVerified: row.emailVerifiedAt !== null,
        isSuspended: row.status === "suspended",
        needsSecondStep:
          row.platformRole !== null || row.hasAuthenticator === 1,
        passwordHash: row.passwordHash,
      }
    )
  }

  async createAccount({
    displayName,
    email,
    passwordHash,
  }: Parameters<AuthRepository["createAccount"]>[0]) {
    const id = crypto.randomUUID()
    const [[created]] = await this.db.batch([
      this.db
        .insert(users)
        .values({ id, displayName, email })
        .onConflictDoNothing({ target: users.email })
        .returning({ id: users.id }),
      // Finds no user, and inserts nothing, when the email was taken.
      this.insertPassword(passwordHash, eq(users.id, id)),
    ])
    return created?.id
  }

  async replaceHash(userId: string, oldHash: string, newHash: string) {
    await this.db
      .update(userCredentials)
      .set({ passwordHash: newHash })
      .where(
        and(
          eq(userCredentials.userId, userId),
          eq(userCredentials.passwordHash, oldHash)
        )
      )
  }

  async createSession({
    tokenHash,
    userId,
    passwordHash,
    expiresAt,
  }: Parameters<AuthRepository["createSession"]>[0]) {
    const now = new Date()
    const id = crypto.randomUUID()
    const [, , created] = await this.db.batch([
      this.db
        .delete(sessions)
        .where(and(eq(sessions.userId, userId), lt(sessions.expiresAt, now))),
      this.db.insert(sessions).select(
        this.db
          .select({
            id: sql<string>`${id}`.as("id"),
            userId: userCredentials.userId,
            client: sql<"web">`'web'`.as("client"),
            secondStepAt: sql<Date | null>`null`.as("second_step_at"),
            expiresAt: sql<Date>`${expiresAt.getTime()}`.as("expires_at"),
            createdAt: sql<Date>`${now.getTime()}`.as("created_at"),
          })
          .from(userCredentials)
          .where(
            and(
              eq(userCredentials.userId, userId),
              eq(userCredentials.passwordHash, passwordHash)
            )
          )
      ),
      // Finds no session, and inserts nothing, when the password changed.
      this.db
        .insert(sessionTokens)
        .select(
          this.db
            .select({
              tokenHash: sql<string>`${tokenHash}`.as("token_hash"),
              sessionId: sessions.id,
              kind: sql<"cookie">`'cookie'`.as("kind"),
              expiresAt: sessions.expiresAt,
              usedAt: sql<Date | null>`null`.as("used_at"),
            })
            .from(sessions)
            .where(eq(sessions.id, id))
        )
        .returning({ sessionId: sessionTokens.sessionId }),
    ])
    return created.length > 0
  }

  async findSessionUser(tokenHash: string) {
    const row = await this.db
      .select(userColumns)
      .from(sessionTokens)
      .innerJoin(sessions, eq(sessions.id, sessionTokens.sessionId))
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(liveCookie(tokenHash), not(owesSecondStep)))
      .get()
    return row && toAuthUser(row)
  }

  async deleteSession(tokenHash: string) {
    await this.db
      .delete(sessions)
      .where(
        inArray(
          sessions.id,
          this.db
            .select({ id: sessionTokens.sessionId })
            .from(sessionTokens)
            .where(eq(sessionTokens.tokenHash, tokenHash))
        )
      )
  }

  countOtherSessions(userId: string, tokenHash: string) {
    return this.db.$count(
      sessions,
      and(
        this.otherSessions(userId, tokenHash),
        gt(sessions.expiresAt, new Date())
      )
    )
  }

  async deleteOtherSessions(userId: string, tokenHash: string) {
    await this.db.delete(sessions).where(this.otherSessions(userId, tokenHash))
  }

  private otherSessions(userId: string, tokenHash: string) {
    return and(
      eq(sessions.userId, userId),
      notInArray(
        sessions.id,
        this.db
          .select({ id: sessionTokens.sessionId })
          .from(sessionTokens)
          .where(eq(sessionTokens.tokenHash, tokenHash))
      )
    )
  }

  async saveEmailToken(token: Parameters<AuthRepository["saveEmailToken"]>[0]) {
    await this.db.batch([
      this.db
        .delete(emailTokens)
        .where(
          and(
            eq(emailTokens.userId, token.userId),
            lt(emailTokens.expiresAt, new Date())
          )
        ),
      this.db.insert(emailTokens).values(token),
    ])
  }

  async findEmailTokenOwner(tokenHash: string, purpose: EmailTokenPurpose) {
    const row = await this.db
      .select({ email: users.email })
      .from(emailTokens)
      .innerJoin(users, eq(users.id, emailTokens.userId))
      .where(this.liveToken(tokenHash, purpose))
      .get()
    return row?.email
  }

  async verifyEmail(tokenHash: string) {
    const owner = this.tokenOwner(tokenHash, "verify_email")
    const [, spent] = await this.db.batch([
      this.markVerified(owner),
      this.spendToken(tokenHash, "verify_email"),
    ])
    return spent.length > 0
  }

  async resetPassword(tokenHash: string, passwordHash: string) {
    const owner = this.tokenOwner(tokenHash, "reset_password")
    const [, , , spent] = await this.db.batch([
      this.insertPassword(
        passwordHash,
        sql`${users.id} in ${owner}`
      ).onConflictDoUpdate({
        target: userCredentials.userId,
        set: { passwordHash },
      }),
      // The link reached their inbox, which is all verification asks.
      this.markVerified(owner),
      this.db.delete(sessions).where(sql`${sessions.userId} in ${owner}`),
      // Last: the statements above find the person through this row.
      this.deleteLinks(owner),
    ])
    return spent.length > 0
  }

  async changeEmail(tokenHash: string) {
    const owner = this.tokenOwner(tokenHash, "change_email")
    const newEmail = this.db
      .select({ newEmail: emailTokens.newEmail })
      .from(emailTokens)
      .where(this.liveToken(tokenHash, "change_email"))
    const [changed] = await this.db.batch([
      this.db
        .update(users)
        .set({ email: sql`${newEmail}`, emailVerifiedAt: new Date() })
        .where(
          and(
            sql`${users.id} in ${owner}`,
            eq(users.status, "active"),
            sql`not exists (select 1 from users taken where taken.email = ${newEmail})`
          )
        )
        .returning({ id: users.id }),
      // A reset link in the old inbox must not open the account any more.
      this.deleteLinks(owner),
    ])
    return changed.length > 0
  }

  async changePassword({
    userId,
    oldHash,
    newHash,
    sessionTokenHash,
    newSessionTokenHash,
  }: Parameters<AuthRepository["changePassword"]>[0]) {
    const [changed] = await this.db.batch([
      this.db
        .update(userCredentials)
        .set({ passwordHash: newHash })
        .where(
          and(
            eq(userCredentials.userId, userId),
            eq(userCredentials.passwordHash, oldHash)
          )
        )
        .returning({ userId: userCredentials.userId }),
      this.db
        .delete(sessions)
        .where(this.otherSessions(userId, sessionTokenHash)),
      this.db.delete(emailTokens).where(eq(emailTokens.userId, userId)),
      this.db
        .update(sessionTokens)
        .set({ tokenHash: newSessionTokenHash })
        .where(eq(sessionTokens.tokenHash, sessionTokenHash)),
    ])
    return changed.length > 0
  }

  /** Every unused link of this person, whatever it is for. */
  private deleteLinks(owner: ReturnType<D1AuthRepository["tokenOwner"]>) {
    return this.db
      .delete(emailTokens)
      .where(sql`${emailTokens.userId} in ${owner}`)
      .returning({ userId: emailTokens.userId })
  }

  private insertPassword(passwordHash: string, who: ReturnType<typeof eq>) {
    return this.db.insert(userCredentials).select(
      this.db
        .select({
          userId: users.id,
          passwordHash: sql<string>`${passwordHash}`.as("password_hash"),
        })
        .from(users)
        .where(who)
    )
  }

  private liveToken(tokenHash: string, purpose: EmailTokenPurpose) {
    return and(
      eq(emailTokens.tokenHash, tokenHash),
      eq(emailTokens.purpose, purpose),
      gt(emailTokens.expiresAt, new Date())
    )
  }

  private tokenOwner(tokenHash: string, purpose: EmailTokenPurpose) {
    return this.db
      .select({ userId: emailTokens.userId })
      .from(emailTokens)
      .where(this.liveToken(tokenHash, purpose))
  }

  /** Takes the person's other links for the same purpose with it. */
  private spendToken(tokenHash: string, purpose: EmailTokenPurpose) {
    const owner = this.tokenOwner(tokenHash, purpose)
    return this.db
      .delete(emailTokens)
      .where(
        and(
          eq(emailTokens.purpose, purpose),
          sql`${emailTokens.userId} in ${owner}`
        )
      )
      .returning({ userId: emailTokens.userId })
  }

  private markVerified(owner: ReturnType<D1AuthRepository["tokenOwner"]>) {
    return this.db
      .update(users)
      .set({
        emailVerifiedAt: sql`coalesce(${users.emailVerifiedAt}, ${Date.now()})`,
      })
      .where(sql`${users.id} in ${owner}`)
  }
}

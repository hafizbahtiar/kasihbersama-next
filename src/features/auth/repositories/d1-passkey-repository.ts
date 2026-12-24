import { and, asc, eq, gt, isNull, lt, sql } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import {
  loginChallenges,
  passkeys,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { MAX_PASSKEYS } from "../types/passkey.ts"
import { hasAuthenticator } from "./live-cookie.ts"
import { insertSession } from "./new-session.ts"
import type { NewPasskey, PasskeyRepository } from "./passkey-repository.ts"

const purposeOf = (userId: string | null) =>
  userId ? "passkey_register" : "passkey_login"

export class D1PasskeyRepository implements PasskeyRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async saveChallenge({
    challengeHash,
    userId,
    expiresAt,
  }: Parameters<PasskeyRepository["saveChallenge"]>[0]) {
    await this.db.batch([
      this.db
        .delete(loginChallenges)
        .where(lt(loginChallenges.expiresAt, new Date())),
      this.db.insert(loginChallenges).values({
        challengeHash,
        purpose: purposeOf(userId),
        userId,
        data: {},
        expiresAt,
      }),
    ])
  }

  async spendChallenge(challengeHash: string, userId: string | null) {
    const spent = await this.db
      .delete(loginChallenges)
      .where(
        and(
          eq(loginChallenges.challengeHash, challengeHash),
          eq(loginChallenges.purpose, purposeOf(userId)),
          userId
            ? eq(loginChallenges.userId, userId)
            : isNull(loginChallenges.userId),
          gt(loginChallenges.expiresAt, new Date())
        )
      )
      .returning({ hash: loginChallenges.challengeHash })
    return spent.length > 0
  }

  list(userId: string) {
    return this.db
      .select({
        id: passkeys.credentialId,
        name: passkeys.name,
        createdAt: passkeys.createdAt,
        lastUsedAt: passkeys.lastUsedAt,
      })
      .from(passkeys)
      .where(eq(passkeys.userId, userId))
      .orderBy(asc(passkeys.createdAt))
  }

  async find(id: string) {
    const row = await this.db
      .select({
        passkey: passkeys,
        status: users.status,
        platformRole: users.platformRole,
        emailVerifiedAt: users.emailVerifiedAt,
        hasAuthenticator,
      })
      .from(passkeys)
      .innerJoin(users, eq(users.id, passkeys.userId))
      .where(eq(passkeys.credentialId, id))
      .get()
    return (
      row && {
        id: row.passkey.credentialId,
        userId: row.passkey.userId,
        publicKey: row.passkey.publicKey,
        signCount: row.passkey.signCount,
        transports: row.passkey.transports,
        isEmailVerified: row.emailVerifiedAt !== null,
        isSuspended: row.status === "suspended",
        needsSecondStep:
          row.platformRole !== null || row.hasAuthenticator === 1,
      }
    )
  }

  async create({
    id,
    userId,
    name,
    publicKey,
    signCount,
    transports,
  }: NewPasskey) {
    const created = await this.db
      .insert(passkeys)
      .select(
        this.db
          .select({
            credentialId: sql<string>`${id}`.as("credential_id"),
            publicKey: sql<string>`${publicKey}`.as("public_key"),
            userId: users.id,
            name: sql<string>`${name}`.as("name"),
            signCount: sql<number>`${signCount}`.as("sign_count"),
            transports: sql<string[]>`${JSON.stringify(transports)}`.as(
              "transports"
            ),
            createdAt: sql<Date>`${Date.now()}`.as("created_at"),
            lastUsedAt: sql<Date | null>`null`.as("last_used_at"),
          })
          .from(users)
          .where(
            and(
              eq(users.id, userId),
              sql`(select count(*) from ${passkeys} where ${passkeys.userId} = ${userId}) < ${MAX_PASSKEYS}`
            )
          )
      )
      .onConflictDoNothing()
      .returning({ id: passkeys.credentialId })
    return created.length > 0
  }

  async rename(userId: string, id: string, name: string) {
    const renamed = await this.db
      .update(passkeys)
      .set({ name })
      .where(and(eq(passkeys.userId, userId), eq(passkeys.credentialId, id)))
      .returning({ id: passkeys.credentialId })
    return renamed.length > 0
  }

  async delete(userId: string, id: string) {
    const deleted = await this.db
      .delete(passkeys)
      .where(and(eq(passkeys.userId, userId), eq(passkeys.credentialId, id)))
      .returning({ id: passkeys.credentialId })
    return deleted.length > 0
  }

  async createSession(
    { id, signCount }: Parameters<PasskeyRepository["createSession"]>[0],
    {
      newSignCount,
      ...session
    }: Parameters<PasskeyRepository["createSession"]>[1]
  ) {
    const used = await this.db
      .update(passkeys)
      .set({ signCount: newSignCount, lastUsedAt: new Date() })
      .where(
        and(
          eq(passkeys.credentialId, id),
          eq(passkeys.userId, session.userId),
          eq(passkeys.signCount, signCount)
        )
      )
      .returning({ id: passkeys.credentialId })
    return (
      used.length > 0 &&
      insertSession(
        this.db,
        session,
        sql`exists (select 1 from ${passkeys} where ${passkeys.credentialId} = ${id} and ${passkeys.userId} = ${users.id})`
      )
    )
  }
}

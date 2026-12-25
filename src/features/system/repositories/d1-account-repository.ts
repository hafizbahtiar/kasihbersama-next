import { and, desc, eq, isNull, ne } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { users } from "../../../infrastructure/database/schema/index.ts"
import type { AccountRow } from "../types/account.ts"
import type { AccountRepository } from "./account-repository.ts"
import { runsPlatform } from "./runs-platform.ts"

export class D1AccountRepository implements AccountRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async list() {
    // shortcut: everyone at once, search in SQL once there are thousands.
    return (await this.select().orderBy(desc(users.createdAt))).map(asRow)
  }

  async find(id: string) {
    const [row] = await this.select().where(eq(users.id, id))
    return row && asRow(row)
  }

  async setSuspended(actorId: string, id: string, isSuspended: boolean) {
    const status = isSuspended ? "suspended" : "active"
    const changed = await this.db
      .update(users)
      .set({ status })
      .where(
        and(
          eq(users.id, id),
          isNull(users.platformRole),
          ne(users.status, status),
          runsPlatform(actorId)
        )
      )
      .returning({ id: users.id })
    return changed.length > 0
  }

  private select() {
    return this.db
      .select({
        id: users.id,
        displayName: users.displayName,
        email: users.email,
        status: users.status,
        emailVerifiedAt: users.emailVerifiedAt,
        platformRole: users.platformRole,
        createdAt: users.createdAt,
      })
      .from(users)
      .$dynamic()
  }
}

type Selected = Pick<
  typeof users.$inferSelect,
  | "id"
  | "displayName"
  | "email"
  | "status"
  | "emailVerifiedAt"
  | "platformRole"
  | "createdAt"
>

const asRow = ({
  status,
  emailVerifiedAt,
  platformRole,
  ...row
}: Selected): AccountRow => ({
  ...row,
  status:
    status === "suspended" || emailVerifiedAt
      ? status
      : ("unverified" as const),
  isSuperAdmin: platformRole !== null,
})

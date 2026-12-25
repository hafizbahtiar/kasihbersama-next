import { sql } from "drizzle-orm"

/** Checked again in the same statement: they may have just lost that role. */
export const runsPlatform = (actorId: string) =>
  sql`exists (select 1 from users a where a.id = ${actorId}
    and a.platform_role = 'super_admin' and a.status = 'active')`

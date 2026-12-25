import { eq } from "drizzle-orm"

import type { Database } from "../database/client.ts"
import { aiSettings } from "../database/schema/index.ts"
import {
  asChoice,
  DEFAULT_CHOICE,
  type AiSetting,
  type AiUse,
} from "./models.ts"

/** What super admins chose for each use. */
export class AiSettings {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  /** The default until something is chosen, or when that left the list. */
  async get(use: AiUse): Promise<AiSetting> {
    const [row] = await this.db
      .select()
      .from(aiSettings)
      .where(eq(aiSettings.use, use))
    return {
      ...(asChoice(use, row) ?? DEFAULT_CHOICE),
      isActive: row?.isActive ?? true,
    }
  }

  async save(use: AiUse, setting: AiSetting) {
    await this.db
      .insert(aiSettings)
      .values({ use, ...setting })
      .onConflictDoUpdate({ target: aiSettings.use, set: setting })
  }
}

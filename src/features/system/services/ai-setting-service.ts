import type { AiSettings } from "../../../infrastructure/ai/ai-settings.ts"
import {
  AI_USES,
  asChoice,
  isAiUse,
  type AiChoice,
  type AiUse,
} from "../../../infrastructure/ai/models.ts"
import { AppError } from "../../../shared/lib/app-error.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { parseActive, requireSuperAdmin } from "./access.ts"

/** Which model answers each use of AI. */
export class AiSettingService {
  private readonly settings: Pick<AiSettings, "get" | "save">

  constructor(settings: Pick<AiSettings, "get" | "save">) {
    this.settings = settings
  }

  async list(user: AuthUser) {
    requireSuperAdmin(user)
    return Promise.all(
      (Object.keys(AI_USES) as AiUse[]).map(async (use) => ({
        use,
        ...(await this.settings.get(use)),
      }))
    )
  }

  async save(user: AuthUser, rawUse: unknown, raw: unknown) {
    requireSuperAdmin(user)
    const use = parseUse(rawUse)
    await this.settings.save(user.id, use, {
      ...parseChoice(use, raw),
      isActive: parseActive((raw as { isActive?: unknown } | null)?.isActive),
    })
  }
}

export function parseUse(raw: unknown): AiUse {
  if (!isAiUse(raw)) {
    throw notOffered()
  }
  return raw
}

export function parseChoice(use: AiUse, raw: unknown): AiChoice {
  const choice = asChoice(use, raw)
  if (!choice) {
    throw notOffered()
  }
  return choice
}

const notOffered = () =>
  new AppError(
    "ai.choice.invalid",
    "Model atau tahap berfikir ini tidak ditawarkan untuk ciri ini."
  )

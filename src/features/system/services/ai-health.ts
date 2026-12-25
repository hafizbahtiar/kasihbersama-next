import type { AiModel } from "../../../infrastructure/ai/ai-model.ts"
import {
  AI_PROVIDERS,
  modelsFor,
  type AiChoice,
  type AiProvider,
  type AiUse,
} from "../../../infrastructure/ai/models.ts"
import { AppError } from "../../../shared/lib/app-error.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { explainAiError } from "../lib/ai.ts"
import type { AiHealth } from "../types/system.ts"
import { requireSuperAdmin } from "./access.ts"
import { parseChoice, parseUse } from "./ai-setting-service.ts"

const DAY = 24 * 60 * 60_000

type Dependencies = {
  /** Undefined without a key. */
  createModel: (choice: AiChoice) => AiModel | undefined
  limiter: {
    allow(key: string, limit: number, windowMs: number): Promise<boolean>
  }
}

/**
 * Asks for one word: from `raw`, one choice, or else from every model offered
 * for this use, all at once and thinking their least.
 */
export async function checkAiModels(
  user: AuthUser,
  { createModel, limiter }: Dependencies,
  rawUse: unknown,
  raw?: unknown
): Promise<AiHealth[]> {
  requireSuperAdmin(user)
  const use = parseUse(rawUse)
  const choices = raw === undefined ? everyChoice(use) : [parseChoice(use, raw)]
  // Each one is paid for, so each one counts.
  for (let asked = 0; asked < choices.length; asked++) {
    if (!(await limiter.allow("ai:check", 100, DAY))) {
      throw new AppError(
        "rate_limit.exceeded",
        "Had 100 semakan sehari sudah dicapai. Cuba lagi esok."
      )
    }
  }
  return Promise.all(
    choices.map(async (choice) => {
      const model = createModel(choice)
      const startedAt = Date.now()
      const problem = model
        ? await model
            .complete({
              system: "Answer with the single word OK.",
              content: [{ type: "text", text: "Are you there?" }],
              maxTokens: 10,
              // Someone waits for the slowest of a whole list.
              timeoutMs: raw === undefined ? 10_000 : 20_000,
            })
            .then(() => null, explainAiError)
        : "Pembekal ini belum ada kunci API."
      return {
        model: choice.model,
        milliseconds: Date.now() - startedAt,
        problem,
      }
    })
  )
}

const everyChoice = (use: AiUse): AiChoice[] =>
  (Object.keys(AI_PROVIDERS) as AiProvider[]).flatMap((provider) =>
    modelsFor(use, provider).map(({ id, reasoning }) => ({
      provider,
      model: id,
      reasoning: reasoning[0],
    }))
  )

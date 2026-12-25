import { AiError, type AiModel } from "../../../infrastructure/ai/ai-model.ts"
import { AppError } from "../../../shared/lib/app-error.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { explainAiError } from "../../system/lib/ai.ts"
import { requireSuperAdmin } from "../../system/services/access.ts"
import { ReceiptReader } from "./receipt-reader.ts"

/** One real reading with a model, before it is chosen. It says what went wrong. */
export async function testReceiptReading(
  user: AuthUser,
  model: AiModel | undefined,
  picture: unknown,
  limiter: ConstructorParameters<typeof ReceiptReader>[0]["limiter"]
) {
  requireSuperAdmin(user)
  if (!model) {
    throw new AppError("ai.key.missing", "Pembekal ini belum ada kunci API.")
  }
  let failure: unknown
  let milliseconds = 0
  const reader = new ReceiptReader({
    limiter,
    model: {
      async complete(request) {
        const startedAt = Date.now()
        try {
          return await model.complete(request)
        } catch (cause) {
          failure = cause
          throw cause
        } finally {
          milliseconds = Date.now() - startedAt
        }
      },
    },
  })
  try {
    const draft = await reader.read(user, picture)
    return { draft, milliseconds }
  } catch (cause) {
    if (!(failure instanceof AiError)) {
      throw cause
    }
    throw new AppError("ai.test.failed", explainAiError(failure))
  }
}

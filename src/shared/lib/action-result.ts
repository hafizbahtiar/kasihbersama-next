import { AppError } from "./app-error.ts"
import { logError } from "./log-error.ts"

/** What a server action answers. Next.js hides thrown messages in production. */
export type ActionResult<T = void> =
  { ok: true; data: T } | { ok: false; code: string; message: string }

/** On the server: runs a service call and turns its errors into a result. */
export async function toActionResult<T>(
  run: () => Promise<T>
): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await run() }
  } catch (cause) {
    if (cause instanceof AppError) {
      return { ok: false, code: cause.code, message: cause.message }
    }
    logError("Server action:", cause)
    return {
      ok: false,
      code: "internal",
      message: "Ralat pelayan. Cuba lagi sebentar lagi.",
    }
  }
}

/** In the browser: the data, or the error thrown again for `useSubmit`. */
export async function unwrap<T>(pending: Promise<ActionResult<T>>) {
  const result = await pending
  if (!result.ok) {
    throw new AppError(result.code, result.message)
  }
  return result.data
}

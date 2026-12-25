/**
 * Answers with `saved` when a row with that id is already there: the first
 * request arrived, and only its answer was lost. Nothing is written twice.
 */
export async function saveOnce<T>(save: () => Promise<T>, saved: T) {
  try {
    return await save()
  } catch (cause) {
    if (isTakenId(cause)) {
      return saved
    }
    throw cause
  }
}

function isTakenId(cause: unknown): boolean {
  return (
    cause instanceof Error &&
    // Drizzle's own message holds the values, so only what D1 said counts.
    ((!("query" in cause) &&
      /UNIQUE constraint failed: \w+\.id\b/.test(cause.message)) ||
      isTakenId(cause.cause))
  )
}

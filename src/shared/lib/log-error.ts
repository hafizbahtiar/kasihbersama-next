/**
 * Use it instead of `console.error` for anything thrown on the server. Drizzle
 * puts a query's values in its message: emails, password hashes, tokens.
 */
export function logError(context: string, cause: unknown) {
  if (cause instanceof Error && "query" in cause && "params" in cause) {
    console.error(context, "Query failed:", cause.query, cause.cause)
  } else {
    console.error(context, cause)
  }
}

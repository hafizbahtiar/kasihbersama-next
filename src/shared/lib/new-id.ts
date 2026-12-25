const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/

/**
 * The id the browser chose for something new. After a lost signal the same
 * request is sent again, and the same id keeps it from being saved twice.
 */
export const asNewId = (value: unknown) =>
  typeof value === "string" && UUID.test(value) ? value : crypto.randomUUID()

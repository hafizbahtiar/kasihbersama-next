/** A failure the person can act on. `message` is Malay copy, shown as it is. */
export class AppError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = "AppError"
    this.code = code
  }
}

/** Turns anything thrown into Malay copy a person can read. */
export function messageForError(cause: unknown) {
  return cause instanceof AppError
    ? cause.message
    : "Tidak dapat hubungi pelayan. Semak sambungan anda dan cuba lagi."
}

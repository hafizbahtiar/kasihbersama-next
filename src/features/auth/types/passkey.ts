/** A way in that lives on someone's phone, computer or password manager. */
export type Passkey = {
  /** Its public id, as browsers give it. */
  id: string
  name: string
  createdAt: Date
  lastUsedAt: Date | null
}

export const MAX_PASSKEYS = 10

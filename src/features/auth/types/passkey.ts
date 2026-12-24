/** A way in that lives on someone's phone, computer or password manager. */
export type Passkey = {
  /** Its public id, as browsers give it. */
  id: string
  name: string
  createdAt: Date
  lastUsedAt: Date | null
}

export const MAX_PASSKEYS = 3

/** The error code that says to ask for the password, and a code if there is one. */
export const PROOF_NEEDED = "auth.proof.needed"

/** Where a passkey is added from, as the browser tells. It only makes a name. */
export type ThisDevice = { device: string; browser: string }

/** An authenticator app someone connected. */
export type Authenticator = {
  id: string
  name: string
  createdAt: Date
}

export type SecondStepStatus = {
  /** Oldest first. Empty when the second step is off. */
  apps: Authenticator[]
  backupCodesLeft: number
}

/** What someone needs to connect an authenticator app. */
export type SecondStepSetup = {
  /** For typing in by hand, when the QR code cannot be scanned. */
  secret: string
  /** Opens the authenticator app when this page is on the same phone. */
  uri: string
  /** Only with the first app: later ones share those codes. */
  backupCodes: string[]
  /** The same secret and codes, encrypted: only the server can have made it. */
  sealed: string
}

/** What the form sends back to connect the app. */
export type ConnectInput = { name: string; sealed: string; code: string }

export const MAX_AUTHENTICATORS = 5
export const MAX_AUTHENTICATOR_NAME = 40

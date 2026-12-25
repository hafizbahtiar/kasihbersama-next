export type AccountStatus = "active" | "suspended" | "unverified"

/** Someone's account as super admins see it: nothing of what they keep. */
export type AccountRow = {
  id: string
  displayName: string
  email: string
  status: AccountStatus
  isSuperAdmin: boolean
  /** Also of a suspended one, whose status does not say. */
  isEmailVerified: boolean
  createdAt: Date
}

/** A circle its owner deleted, whose data is still stored. */
export type DeletedCircle = {
  id: string
  name: string
  deletedAt: Date
  ownerName: string | null
  ownerEmail: string | null
}

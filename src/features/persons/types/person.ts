/** Someone being cared for. */
export type Person = {
  id: string
  fullName: string
  /** Set when they are also a member of the circle. */
  linkedUserId: string | null
  linkedName: string | null
}

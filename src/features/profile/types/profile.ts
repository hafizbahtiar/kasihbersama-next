import type { PostcodeInput } from "../../system/types/system.ts"

export type Profile = {
  displayName: string
  phone: string | null
  birthDate: string | null
}
export type AddressInput = PostcodeInput & { label: string; line: string }
export type SavedAddress = AddressInput & { id: string }

/** What a form sends: empty for nothing. */
export type ProfileInput = {
  displayName: string
  phone: string
  birthDate: string
}

/** The name is not here: every member always sees it. */
export type ShareableField = "phone" | "birthDate"

/** What someone lets a circle see. Null for hidden and for empty alike. */
export type SharedProfile = Record<ShareableField, string | null>

export type ProfileShare = {
  circleId: string
  circleName: string
} & Record<ShareableField, boolean>

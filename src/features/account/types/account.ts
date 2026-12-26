import type { ListedVehicle } from "../../vehicles/types/vehicle.ts"
import type { Profile, SavedAddress } from "../../profile/types/profile.ts"
import type { TaxProfile } from "../../profile/types/tax-profile.ts"
import type { CircleRole } from "../../circles/types/circle.ts"
import type {
  businessCustomers,
  businessSales,
  calendarEvents,
  personalEvents,
  personalTasks,
  tasks,
  vehicleServices,
} from "../../../infrastructure/database/schema/index.ts"

export type OwnedCircle = { id: string; name: string }

/** What deleting the account would do to the circles they own. */
export type OwnedCircles = {
  /** Has other members, so someone else must own it first. */
  shared: OwnedCircle[]
  /** Nobody else is in it, so it goes with the account. */
  alone: OwnedCircle[]
}

export type Proof = { password: string; code: string }

/** In `circle`, which is null for what only they see. */
type InCircle<Row> = Row & { circle: string | null }
export type OwnTask = InCircle<
  Omit<typeof personalTasks.$inferSelect, "ownerId" | "businessId"> &
    Partial<Pick<typeof tasks.$inferSelect, "personId">> &
    Partial<Pick<typeof personalTasks.$inferSelect, "businessId">>
>
export type OwnEvent = InCircle<
  Omit<typeof personalEvents.$inferSelect, "ownerId"> &
    Partial<Pick<typeof calendarEvents.$inferSelect, "createdBy">>
>
export type OwnCustomer = Omit<typeof businessCustomers.$inferSelect, "ownerId">
export type OwnSale = Omit<typeof businessSales.$inferSelect, "ownerId">
export type OwnService = typeof vehicleServices.$inferSelect

/** What only this feature reads. The rest comes from the features themselves. */
export type OwnRecords = {
  registeredAt: Date
  circles: { name: string; role: CircleRole; joinedAt: Date }[]
  passkeys: string[]
  authenticators: string[]
  services: OwnService[]
  tasks: OwnTask[]
  events: OwnEvent[]
  sales: OwnSale[]
  customers: OwnCustomer[]
}

/** Everything of theirs, as it is put in the file. */
export type OwnData = OwnRecords & {
  email: string
  avatarId: string | null
  profile: Profile
  addresses: SavedAddress[]
  taxProfiles: TaxProfile[]
  vehicles: ListedVehicle[]
}

/** Pictures to delete: a person's receipts, a profile picture, or a circle's receipts. */
export type FileErasure = {
  kind: "user" | "avatar" | "circle"
  subjectId: string
}

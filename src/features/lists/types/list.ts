import type { LIST_TYPES } from "../../../infrastructure/database/schema/list.ts"
import type { Circle } from "../../circles/types/circle.ts"

export type ListType = (typeof LIST_TYPES)[number]
export type ListInput = { type: ListType; title: string }
export type ItemInput = {
  name: string
  quantity: number
  /** Null when it is simply counted. */
  unit: string | null
  /** For one unit. Null when not known. */
  priceSen: number | null
}
/** The browser picks the id, so sending it again does not add it twice. */
export type NewItem = ItemInput & { id: string }

export type ListItem = ItemInput & {
  id: string
  doneAt: Date | null
  /** Null in a private list, and when that account is gone. */
  doneBy: { name: string; avatarId: string | null } | null
}

export type FamilyList = ListInput & {
  id: string
  createdBy: string | null
  /** When something was last added or ticked. */
  changedAt: Date
  /** In the order they were added. */
  items: ListItem[]
}

/** Where lists are kept. Without a circle, only their owner sees them. */
export type ListPlace = { circle: Circle | null; lists: FamilyList[] }

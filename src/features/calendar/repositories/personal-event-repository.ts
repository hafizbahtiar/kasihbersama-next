import type { FamilyEvent, FamilyEventInput } from "../types/calendar.ts"

/** Events only their owner sees. A change answers false when it is not theirs. */
export interface PersonalEventRepository {
  /** As in `EventRepository`. */
  list(ownerId: string, from: string, to: string): Promise<FamilyEvent[]>
  add(ownerId: string, input: FamilyEventInput, id: string): Promise<void>
  update(ownerId: string, id: string, input: FamilyEventInput): Promise<boolean>
  remove(ownerId: string, id: string): Promise<boolean>
}

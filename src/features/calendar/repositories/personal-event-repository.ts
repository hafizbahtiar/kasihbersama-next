import type { FamilyEvent, FamilyEventInput } from "../types/calendar.ts"

/** Events only their owner sees. A change answers false when it is not theirs. */
export interface PersonalEventRepository {
  /** As in `EventRepository`. */
  list(ownerId: string, from: string, to: string): Promise<FamilyEvent[]>
  add(ownerId: string, input: FamilyEventInput, id: string): Promise<void>
  find(ownerId: string, id: string): Promise<FamilyEvent | undefined>
  /** Only while it is still `event`, as the service saw it. */
  update(
    ownerId: string,
    event: FamilyEvent,
    input: FamilyEventInput
  ): Promise<boolean>
  remove(ownerId: string, id: string): Promise<boolean>
}

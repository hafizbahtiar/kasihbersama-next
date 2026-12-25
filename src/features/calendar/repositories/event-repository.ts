import type { MemberRef } from "../../circles/repositories/circle-repository.ts"
import type { FamilyEvent, FamilyEventInput } from "../types/calendar.ts"

/** `event`: as the service saw it. `subject` is what the history says about it. */
export type EventChange = {
  actor: MemberRef
  event: FamilyEvent
  subject: string
}

/**
 * Changes answer false, and do nothing, as in `CircleRepository`: in every
 * circle they name, or in none, and only while each event is still as seen.
 */
export interface EventRepository {
  /**
   * Those with a day from one to another, both included, by first day and time.
   * With every one that repeats and began by then: the calendar finds its dates.
   */
  list(circleId: string, from: string, to: string): Promise<FamilyEvent[]>
  find(circleId: string, id: string): Promise<FamilyEvent | undefined>
  /** One in each circle. */
  add(
    actors: MemberRef[],
    input: FamilyEventInput,
    subject: string,
    /** Of the one in the first circle. As in `TaskRepository`. */
    id?: string
  ): Promise<boolean>
  update(changes: EventChange[], input: FamilyEventInput): Promise<boolean>
  remove(changes: EventChange[]): Promise<boolean>
}

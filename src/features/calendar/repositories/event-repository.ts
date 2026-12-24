import type { MemberRef } from "../../circles/repositories/circle-repository.ts"
import type { FamilyEvent, FamilyEventInput } from "../types/calendar.ts"

/** Changes answer false, and do nothing, as in `CircleRepository`. */
export interface EventRepository {
  /** Those with a day from one to another, both included, by first day and time. */
  list(circleId: string, from: string, to: string): Promise<FamilyEvent[]>
  find(circleId: string, id: string): Promise<FamilyEvent | undefined>
  add(
    actor: MemberRef,
    input: FamilyEventInput,
    subject: string
  ): Promise<boolean>
  update(
    actor: MemberRef,
    id: string,
    input: FamilyEventInput,
    subject: string
  ): Promise<boolean>
  remove(actor: MemberRef, id: string, subject: string): Promise<boolean>
}

import type { MemberRef } from "../../circles/repositories/circle-repository.ts"
import type { Person } from "../types/person.ts"

export type PersonInput = Pick<Person, "fullName" | "linkedUserId">

/** Changes answer false, and do nothing, as in `CircleRepository`. */
export interface PersonRepository {
  list(circleId: string): Promise<Person[]>
  /** `id`: as in `TaskRepository`. */
  add(actor: MemberRef, person: PersonInput, id?: string): Promise<boolean>
  /** `subject` is what the history says about it. */
  update(
    actor: MemberRef,
    id: string,
    person: PersonInput,
    subject: string
  ): Promise<boolean>
  /** Keeps the row, out of everyone's reach. */
  remove(actor: MemberRef, person: Person): Promise<boolean>
}

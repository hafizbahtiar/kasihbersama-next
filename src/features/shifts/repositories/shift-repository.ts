import type { MemberRef } from "../../circles/repositories/circle-repository.ts"
import type { CircleAction } from "../../circles/types/circle.ts"
import type { Shift, ShiftDetails, ShiftInput } from "../types/shift.ts"

export type ShiftChange = Partial<ShiftDetails & Pick<Shift, "weekday">>

/**
 * Changes answer false, and do nothing, as in `CircleRepository`. Also when
 * someone else took the shift after `shift` was read.
 */
export interface ShiftRepository {
  /** From Monday morning to Sunday night. */
  list(circleId: string): Promise<Shift[]>
  /** One shift for each day, or none at all. */
  add(actor: MemberRef, input: ShiftInput, subject: string): Promise<boolean>
  update(
    actor: MemberRef,
    shift: Shift,
    change: ShiftChange,
    action: CircleAction,
    subject: string
  ): Promise<boolean>
  remove(actor: MemberRef, shift: Shift, subject: string): Promise<boolean>
}

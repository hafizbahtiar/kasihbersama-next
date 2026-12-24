export type Shift = {
  id: string
  personId: string
  personName: string
  /** 1 is Monday, 7 is Sunday. */
  weekday: number
  /** `HH:MM` in Malaysia. Ends the next day if `endsAt` is not later. */
  startsAt: string
  endsAt: string
  assigneeId: string | null
  assigneeName: string | null
  createdBy: string | null
}

export type ShiftDetails = Pick<
  Shift,
  "personId" | "startsAt" | "endsAt" | "assigneeId"
>

/** What the form fills in. Adding may repeat it on several days. */
export type ShiftInput = ShiftDetails & { weekdays: number[] }

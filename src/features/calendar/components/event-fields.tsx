import { DateField } from "@/shared/components/form/date-field"
import { TextField } from "@/shared/components/form/text-field"

import type { FamilyEvent, FamilyEventInput } from "../types/calendar"

export function EventFields({
  event,
  day,
}: {
  event?: FamilyEvent
  /** For a new one. */
  day: string
}) {
  return (
    <>
      <TextField
        label="Acara"
        name="title"
        defaultValue={event?.title}
        placeholder="Kenduri di rumah Pak Long"
        maxLength={200}
        autoFocus
        required
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <DateField
          label="Tarikh"
          name="day"
          defaultValue={event?.day ?? day}
          required
        />
        <TextField
          label="Masa (pilihan)"
          name="startsAt"
          type="time"
          defaultValue={event?.startsAt ?? undefined}
        />
      </div>
      <TextField
        label="Tempat (pilihan)"
        name="place"
        defaultValue={event?.place ?? undefined}
        placeholder="Dewan Taman Indah"
        maxLength={200}
      />
    </>
  )
}

export function readEventFields(form: FormData): FamilyEventInput {
  return {
    title: String(form.get("title")),
    day: String(form.get("day")),
    startsAt: String(form.get("startsAt")) || null,
    place: String(form.get("place")) || null,
  }
}

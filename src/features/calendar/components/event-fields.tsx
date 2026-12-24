import { DateField } from "@/shared/components/form/date-field"
import { TextField } from "@/shared/components/form/text-field"
import { useIsMobile } from "@/shared/hooks/use-mobile"

import type { FamilyEvent, FamilyEventInput } from "../types/calendar"

export function EventFields({
  event,
  day,
}: {
  event?: FamilyEvent
  /** For a new one. */
  day: string
}) {
  const isMobile = useIsMobile()
  return (
    <>
      <TextField
        label="Acara"
        name="title"
        defaultValue={event?.title}
        placeholder="Kenduri di rumah Pak Long"
        maxLength={200}
        // On a phone the keyboard would push the form up while it slides in.
        autoFocus={!isMobile}
        required
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <DateField
          label="Tarikh mula"
          name="day"
          defaultValue={event?.day ?? day}
          required
        />
        <TextField
          label="Masa mula (pilihan)"
          name="startsAt"
          type="time"
          defaultValue={event?.startsAt ?? undefined}
        />
        <DateField
          label="Tarikh tamat (jika hari lain)"
          name="endsOn"
          defaultValue={event?.endsOn}
        />
        <TextField
          label="Masa tamat (pilihan)"
          name="endsAt"
          type="time"
          defaultValue={event?.endsAt ?? undefined}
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
    endsOn: String(form.get("endsOn")) || null,
    endsAt: String(form.get("endsAt")) || null,
    place: String(form.get("place")) || null,
  }
}

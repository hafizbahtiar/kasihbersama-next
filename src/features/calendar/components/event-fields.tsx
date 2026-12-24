import { ChoiceField } from "@/shared/components/form/choice-field"
import { DateField } from "@/shared/components/form/date-field"
import { NotesField } from "@/shared/components/form/notes-field"
import { TextField } from "@/shared/components/form/text-field"
import { useIsMobile } from "@/shared/hooks/use-mobile"

import { LABELS } from "../lib/labels"
import type {
  EventLabel,
  FamilyEvent,
  FamilyEventInput,
} from "../types/calendar"

const NO_LABEL = "none"
const ONCE = "once"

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
      <ChoiceField
        label="Ulang"
        name="repeat"
        defaultValue={event?.repeat ?? ONCE}
        options={[
          { value: ONCE, label: "Tidak berulang" },
          { value: "yearly", label: "Setiap tahun" },
        ]}
      />
      <TextField
        label="Tempat (pilihan)"
        name="place"
        defaultValue={event?.place ?? undefined}
        placeholder="Dewan Taman Indah"
        maxLength={200}
      />
      <ChoiceField
        label="Label"
        name="label"
        defaultValue={event?.label ?? NO_LABEL}
        options={[
          { value: NO_LABEL, label: "Tiada label" },
          ...Object.entries(LABELS).map(([value, { label }]) => ({
            value,
            label,
          })),
        ]}
      />
      <NotesField
        label="Nota (pilihan)"
        name="notes"
        defaultValue={event?.notes ?? undefined}
        placeholder="Bawa kuih. Parkir di belakang dewan."
        maxLength={1000}
      />
    </>
  )
}

export function readEventFields(form: FormData): FamilyEventInput {
  const text = (name: string) => String(form.get(name) ?? "")
  const label = text("label") || NO_LABEL
  return {
    title: text("title"),
    day: text("day"),
    startsAt: text("startsAt") || null,
    endsOn: text("endsOn") || null,
    endsAt: text("endsAt") || null,
    place: text("place") || null,
    label: label === NO_LABEL ? null : (label as EventLabel),
    notes: text("notes") || null,
    repeat: text("repeat") === "yearly" ? "yearly" : null,
  }
}

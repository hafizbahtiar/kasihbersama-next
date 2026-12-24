"use client"

import { useId, useState } from "react"

import type { Circle } from "@/features/circles/types/circle"
import { ChoiceField } from "@/shared/components/form/choice-field"
import { Checkbox } from "@/shared/components/ui/checkbox"
import {
  Field,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/shared/components/ui/field"
import { AppError } from "@/shared/lib/app-error"

const ME = "me"
const ALL = "all"
const SOME = "some"

/** Who sees a new event: its author alone, one circle, a few, or all. */
export function AudienceField({
  circles,
  defaultCircleId,
}: {
  circles: Circle[]
  defaultCircleId?: string | null
}) {
  const id = useId()
  // Nobody else sees it by accident.
  const start = circles.some((circle) => circle.id === defaultCircleId)
    ? defaultCircleId!
    : ME
  const [audience, setAudience] = useState(start)

  return (
    <>
      <ChoiceField
        label="Siapa boleh melihatnya"
        name="audience"
        defaultValue={start}
        onChange={setAudience}
        options={[
          { value: ME, label: "Saya sahaja" },
          ...circles.map(({ id, name }) => ({ value: id, label: name })),
          ...(circles.length > 2
            ? [{ value: SOME, label: "Beberapa circle" }]
            : []),
          ...(circles.length > 1
            ? [{ value: ALL, label: `Semua circle (${circles.length})` }]
            : []),
        ]}
      />
      {audience === SOME ? (
        <FieldSet>
          <FieldLegend variant="label">Pilih circle</FieldLegend>
          <div className="grid gap-3 sm:grid-cols-2">
            {circles.map((circle) => (
              <Field key={circle.id} orientation="horizontal">
                <Checkbox
                  id={`${id}-${circle.id}`}
                  name="circle"
                  value={circle.id}
                />
                <FieldLabel
                  htmlFor={`${id}-${circle.id}`}
                  className="min-w-0 wrap-anywhere"
                >
                  {circle.name}
                </FieldLabel>
              </Field>
            ))}
          </div>
        </FieldSet>
      ) : null}
    </>
  )
}

/** The circles it goes in. None: only for its author. */
export function readAudienceField(form: FormData, circles: Circle[]) {
  const audience = String(form.get("audience") ?? ME)
  if (audience === ME) {
    return []
  }
  if (audience === ALL) {
    return circles.map(({ id }) => id)
  }
  if (audience !== SOME) {
    return [audience]
  }
  const picked = form.getAll("circle").map(String)
  if (!picked.length) {
    // Not the same as nobody: it would quietly be kept private.
    throw new AppError(
      "event.audience.invalid",
      "Pilih sekurang-kurangnya satu circle."
    )
  }
  return picked
}

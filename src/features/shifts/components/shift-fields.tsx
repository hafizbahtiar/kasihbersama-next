"use client"

import { useId } from "react"

import {
  HelperField,
  readHelperField,
} from "@/features/circles/components/helper-field"
import type { CircleMember } from "@/features/circles/types/circle"
import type { Person } from "@/features/persons/types/person"
import { ChoiceField } from "@/shared/components/form/choice-field"
import { Checkbox } from "@/shared/components/ui/checkbox"
import {
  Field,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"

import { WEEKDAYS } from "../lib/week"
import type { Shift, ShiftInput } from "../types/shift"

export function ShiftFields({
  shift,
  persons,
  members,
  userId,
}: {
  shift?: Shift
  persons: Person[]
  members: CircleMember[]
  userId: string
}) {
  const id = useId()

  return (
    <>
      <ChoiceField
        label="Jaga siapa"
        name="person"
        defaultValue={shift?.personId ?? persons[0].id}
        options={persons.map((person) => ({
          value: person.id,
          label: person.fullName,
        }))}
      />
      {shift ? (
        <ChoiceField
          label="Hari"
          name="day"
          defaultValue={String(shift.weekday)}
          options={WEEKDAYS.map(({ weekday, name }) => ({
            value: String(weekday),
            label: name,
          }))}
        />
      ) : (
        <FieldSet>
          <FieldLegend variant="label">Hari</FieldLegend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {WEEKDAYS.map(({ weekday, name }) => (
              <Field key={weekday} orientation="horizontal">
                <Checkbox
                  id={`${id}-${weekday}`}
                  name="day"
                  value={String(weekday)}
                />
                <FieldLabel htmlFor={`${id}-${weekday}`}>{name}</FieldLabel>
              </Field>
            ))}
          </div>
        </FieldSet>
      )}
      <div className="grid grid-cols-2 gap-x-4 gap-y-2">
        <Field>
          <FieldLabel htmlFor={`${id}-start`}>Mula</FieldLabel>
          <Input
            id={`${id}-start`}
            name="start"
            type="time"
            defaultValue={shift?.startsAt ?? "08:00"}
            required
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-end`}>Tamat</FieldLabel>
          <Input
            id={`${id}-end`}
            name="end"
            type="time"
            defaultValue={shift?.endsAt ?? "18:00"}
            aria-describedby={`${id}-overnight`}
            required
          />
        </Field>
        <FieldDescription id={`${id}-overnight`} className="col-span-2">
          Jika masa tamat sama atau lebih awal, giliran berakhir esoknya.
        </FieldDescription>
      </div>
      <HelperField
        label="Siapa yang jaga"
        defaultValue={shift?.assigneeId}
        members={members}
        userId={userId}
      />
    </>
  )
}

export function readShiftFields(form: FormData): ShiftInput {
  return {
    personId: String(form.get("person")),
    weekdays: form.getAll("day").map(Number),
    startsAt: String(form.get("start")),
    endsAt: String(form.get("end")),
    assigneeId: readHelperField(form),
  }
}

"use client"

import { useId, useState } from "react"

import {
  HelperField,
  readHelperField,
} from "@/features/circles/components/helper-field"
import type { CircleMember } from "@/features/circles/types/circle"
import {
  ForWhomField,
  readForWhomField,
} from "@/features/persons/components/for-whom-field"
import type { Person } from "@/features/persons/types/person"
import { ChoiceField } from "@/shared/components/form/choice-field"
import { DateField } from "@/shared/components/form/date-field"
import { TextField } from "@/shared/components/form/text-field"
import { Checkbox } from "@/shared/components/ui/checkbox"
import {
  Field,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/shared/components/ui/field"
import { useIsMobile } from "@/shared/hooks/use-mobile"
import { WEEKDAYS } from "@/shared/lib/days"

import type { Repeat, Task, TaskInput } from "../types/task"

const ONCE = "once"
const REPEATS = [
  { value: ONCE, label: "Tidak berulang", date: "Tarikh (pilihan)" },
  { value: "weekly", label: "Setiap minggu", date: "Mula pada (pilihan)" },
  { value: "monthly", label: "Setiap bulan", date: "Tarikh pertama" },
  { value: "yearly", label: "Setiap tahun", date: "Tarikh pertama" },
]

export function TaskFields({
  task,
  persons,
  members,
  userId,
}: {
  task?: Task
  persons: Person[]
  members: CircleMember[]
  userId: string
}) {
  const id = useId()
  const isMobile = useIsMobile()
  const [repeat, setRepeat] = useState<string>(task?.repeat ?? ONCE)
  // One that repeats has a date already, which moves on by itself.
  const dateLabel = task?.repeat
    ? "Tarikh seterusnya"
    : REPEATS.find(({ value }) => value === repeat)!.date

  return (
    <>
      <TextField
        label="Tugasan"
        name="title"
        defaultValue={task?.title}
        placeholder="Bayar bil elektrik"
        maxLength={200}
        // On a phone the keyboard would push the form up while it slides in.
        autoFocus={!isMobile}
        required
      />
      <ForWhomField defaultValue={task?.personId} persons={persons} />
      <ChoiceField
        label="Ulang"
        name="repeat"
        defaultValue={repeat}
        options={REPEATS}
        onChange={setRepeat}
      />
      {repeat === "weekly" ? (
        <FieldSet>
          <FieldLegend variant="label">Hari</FieldLegend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {WEEKDAYS.map(({ weekday, name }) => (
              <Field key={weekday} orientation="horizontal">
                <Checkbox
                  id={`${id}-${weekday}`}
                  name="weekday"
                  value={String(weekday)}
                  defaultSelected={task?.weekdays?.includes(String(weekday))}
                />
                <FieldLabel htmlFor={`${id}-${weekday}`}>{name}</FieldLabel>
              </Field>
            ))}
          </div>
        </FieldSet>
      ) : null}
      <div className="grid grid-cols-2 items-end gap-4">
        <DateField label={dateLabel} name="date" defaultValue={task?.dueOn} />
        <TextField
          label="Masa (pilihan)"
          name="time"
          type="time"
          defaultValue={task?.dueAt ?? undefined}
        />
      </div>
      {repeat === ONCE ? null : (
        <FieldDescription>
          Apabila ditanda selesai, tarikh seterusnya muncul sendiri.
        </FieldDescription>
      )}
      <HelperField
        label="Siapa yang buat"
        defaultValue={task?.assigneeId}
        members={members}
        userId={userId}
      />
    </>
  )
}

export function readTaskFields(form: FormData): TaskInput {
  const repeat = String(form.get("repeat"))
  return {
    title: String(form.get("title")),
    personId: readForWhomField(form),
    dueOn: String(form.get("date")) || null,
    dueAt: String(form.get("time")) || null,
    repeat: repeat === ONCE ? null : (repeat as Repeat),
    weekdays: form.getAll("weekday").join("") || null,
    assigneeId: readHelperField(form),
  }
}

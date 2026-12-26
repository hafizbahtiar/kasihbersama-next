"use client"

import { useId, useState } from "react"

import {
  HelperField,
  readHelperField,
} from "@/features/circles/components/helper-field"
import {
  ForWhomField,
  readForWhomField,
} from "@/features/persons/components/for-whom-field"
import { ChoiceField } from "@/shared/components/form/choice-field"
import { DateField } from "@/shared/components/form/date-field"
import { TextField } from "@/shared/components/form/text-field"
import { TimeField } from "@/shared/components/form/time-field"
import { Checkbox } from "@/shared/components/ui/checkbox"
import {
  Field,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"
import { useIsMobile } from "@/shared/hooks/use-mobile"
import { WEEKDAYS } from "@/shared/lib/days"

import { isBusinessCategory, isCategory } from "../lib/categories"
import type {
  Business,
  Repeat,
  Task,
  TaskInput,
  TaskPlace,
} from "../types/task"
import { inRinggit } from "./payment-form"
import { readBusiness, SpentOnFields } from "./spent-on-fields"

const ONCE = "once"
const REPEATS = [
  { value: ONCE, label: "Tidak berulang", date: "Tarikh (pilihan)" },
  { value: "weekly", label: "Setiap minggu", date: "Mula pada (pilihan)" },
  { value: "monthly", label: "Setiap bulan", date: "Tarikh pertama" },
  { value: "yearly", label: "Setiap tahun", date: "Tarikh pertama" },
]

export function TaskFields({
  task,
  place,
  businesses,
  billFor,
  defaultAssigneeId,
  userId,
}: {
  task?: Task
  /** Undefined for one only its owner sees: nobody else to pick. */
  place?: TaskPlace
  /** The reader's own, which a circle never sees. */
  businesses: Business[]
  /** The business it starts with, where it can only be a bill. */
  billFor?: string
  /** For a new one. */
  defaultAssigneeId: string | null
  userId: string
}) {
  const id = useId()
  const isMobile = useIsMobile()
  const [repeat, setRepeat] = useState<string>(task?.repeat ?? ONCE)
  const [isBill, setIsBill] = useState(task?.isBill ?? Boolean(billFor))
  // One that repeats has a date already, which moves on by itself.
  const dateLabel = task?.repeat
    ? "Tarikh seterusnya"
    : isBill && repeat === ONCE
      ? "Perlu dibayar pada"
      : REPEATS.find(({ value }) => value === repeat)!.date

  return (
    <>
      <TextField
        label={billFor ? "Bil" : "Tugasan"}
        name="title"
        defaultValue={task?.title}
        placeholder="Bayar bil elektrik"
        maxLength={200}
        // On a phone the keyboard would push the form up while it slides in.
        autoFocus={!isMobile}
        required
      />
      {billFor ? (
        <Input type="hidden" name="isBill" value="on" />
      ) : (
        <Field orientation="horizontal">
          <Checkbox
            id={`${id}-bill`}
            name="isBill"
            isSelected={isBill}
            onChange={setIsBill}
          />
          <FieldLabel htmlFor={`${id}-bill`}>
            Ini bil yang perlu dibayar
          </FieldLabel>
        </Field>
      )}
      {isBill ? (
        <SpentOnFields
          key={place?.circle.id}
          isBill
          businesses={place ? [] : businesses}
          businessId={task ? task.businessId : billFor}
          category={task?.category}
        />
      ) : null}
      {isBill ? (
        <TextField
          label="Anggaran jumlah, RM (pilihan)"
          description="Diingatkan mulai tujuh hari sebelum tarikhnya, sehingga dibayar."
          name="amount"
          inputMode="decimal"
          defaultValue={task && inRinggit(task)}
          placeholder="180.50"
          maxLength={12}
        />
      ) : null}
      {place ? (
        <ForWhomField
          key={place.circle.id}
          defaultValue={task?.personId}
          persons={place.persons}
        />
      ) : null}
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
        <TimeField
          label="Masa (pilihan)"
          name="time"
          defaultValue={task?.dueAt}
        />
      </div>
      {repeat === ONCE ? null : (
        <FieldDescription>
          {isBill ? "Selepas dibayar" : "Apabila ditanda selesai"}, tarikh
          seterusnya muncul sendiri.
        </FieldDescription>
      )}
      {place ? (
        <HelperField
          key={place.circle.id}
          label="Siapa yang buat"
          defaultValue={task ? task.assigneeId : defaultAssigneeId}
          members={place.members}
          userId={userId}
        />
      ) : null}
    </>
  )
}

export function readTaskFields(form: FormData): TaskInput {
  const repeat = String(form.get("repeat"))
  const category = form.get("category")
  return {
    title: String(form.get("title")),
    personId: form.has("person") ? readForWhomField(form) : null,
    dueOn: String(form.get("date")) || null,
    dueAt: String(form.get("time")) || null,
    repeat: repeat === ONCE ? null : (repeat as Repeat),
    weekdays: form.getAll("weekday").join("") || null,
    assigneeId: form.has("assignee") ? readHelperField(form) : null,
    isBill: form.has("isBill"),
    amount: String(form.get("amount") ?? ""),
    category:
      isCategory(category) || isBusinessCategory(category) ? category : null,
    businessId: readBusiness(form),
  }
}

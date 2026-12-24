"use client"

import { useId } from "react"

import {
  HelperField,
  readHelperField,
} from "@/features/circles/components/helper-field"
import type { CircleMember } from "@/features/circles/types/circle"
import type { Person } from "@/features/persons/types/person"
import { ChoiceField } from "@/shared/components/form/choice-field"
import { DateField } from "@/shared/components/form/date-field"
import { Field, FieldLabel } from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"

import type { Task, TaskInput } from "../types/task"

const EVERYONE = "everyone"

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
  const titleId = useId()

  return (
    <>
      <Field>
        <FieldLabel htmlFor={titleId}>Tugasan</FieldLabel>
        <Input
          id={titleId}
          name="title"
          defaultValue={task?.title}
          placeholder="Bayar bil elektrik"
          autoComplete="off"
          maxLength={200}
          autoFocus
          required
        />
      </Field>
      <ChoiceField
        label="Untuk siapa"
        name="person"
        defaultValue={task?.personId ?? EVERYONE}
        options={[
          { value: EVERYONE, label: "Seluruh keluarga" },
          ...persons.map(({ id, fullName }) => ({
            value: id,
            label: fullName,
          })),
        ]}
      />
      <DateField
        label="Tarikh (pilihan)"
        name="date"
        defaultValue={task?.dueOn}
      />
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
  const person = String(form.get("person"))
  return {
    title: String(form.get("title")),
    personId: person === EVERYONE ? null : person,
    dueOn: String(form.get("date")) || null,
    assigneeId: readHelperField(form),
  }
}

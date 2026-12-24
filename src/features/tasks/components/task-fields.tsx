"use client"

import { useId } from "react"

import { canDoTasks } from "@/features/circles/lib/permissions"
import type { CircleMember } from "@/features/circles/types/circle"
import type { Person } from "@/features/persons/types/person"
import { Field, FieldLabel } from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"

import type { Task, TaskInput } from "../types/task"
import { ChoiceField } from "./choice-field"

const NOBODY = "none"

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
  const dateId = useId()

  return (
    <>
      <Field>
        <FieldLabel htmlFor={titleId}>Tugasan</FieldLabel>
        <Input
          id={titleId}
          name="title"
          defaultValue={task?.title}
          placeholder="Hantar mak ke klinik"
          autoComplete="off"
          maxLength={200}
          autoFocus
          required
        />
      </Field>
      <ChoiceField
        label="Untuk siapa"
        name="person"
        defaultValue={task?.personId ?? persons[0].id}
        options={persons.map(({ id, fullName }) => ({
          value: id,
          label: fullName,
        }))}
      />
      <Field>
        <FieldLabel htmlFor={dateId}>Tarikh (pilihan)</FieldLabel>
        <Input
          id={dateId}
          name="date"
          type="date"
          min="2000-01-01"
          max="2099-12-31"
          defaultValue={task?.dueOn ?? undefined}
        />
      </Field>
      <ChoiceField
        label="Siapa yang buat"
        name="assignee"
        defaultValue={task?.assigneeId ?? NOBODY}
        options={[
          { value: NOBODY, label: "Belum ada orang" },
          ...members
            .filter(({ role }) => canDoTasks(role))
            .map((member) => ({
              value: member.userId,
              label:
                member.userId === userId
                  ? `${member.displayName} (anda)`
                  : member.displayName,
            })),
        ]}
      />
    </>
  )
}

export function readTaskFields(form: FormData): TaskInput {
  const assignee = String(form.get("assignee"))
  return {
    title: String(form.get("title")),
    personId: String(form.get("person")),
    dueOn: String(form.get("date")) || null,
    assigneeId: assignee === NOBODY ? null : assignee,
  }
}

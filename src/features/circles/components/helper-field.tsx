"use client"

import { ChoiceField } from "@/shared/components/form/choice-field"

import { canDoTasks } from "../lib/permissions"
import type { CircleMember } from "../types/circle"

const NAME = "assignee"
const NOBODY = "none"

/** Who does the work: only members who may, or nobody yet. */
export function HelperField({
  label,
  defaultValue,
  members,
  userId,
}: {
  label: string
  defaultValue?: string | null
  members: CircleMember[]
  userId: string
}) {
  return (
    <ChoiceField
      label={label}
      name={NAME}
      defaultValue={defaultValue ?? NOBODY}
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
  )
}

export function readHelperField(form: FormData) {
  const helper = String(form.get(NAME))
  return helper === NOBODY ? null : helper
}

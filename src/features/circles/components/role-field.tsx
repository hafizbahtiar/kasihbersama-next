"use client"

import { useId, useState } from "react"

import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/shared/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"

import { ROLE_DESCRIPTIONS, ROLE_LABELS } from "../lib/labels"
import type { InvitableRole } from "../types/circle"

export function RoleField({
  roles,
  defaultRole,
}: {
  roles: readonly InvitableRole[]
  defaultRole: InvitableRole
}) {
  const labelId = useId()
  const [role, setRole] = useState(defaultRole)

  return (
    <Field>
      <FieldLabel id={labelId}>Peranan</FieldLabel>
      <Select
        name="role"
        className="w-full"
        aria-labelledby={labelId}
        value={role}
        onChange={(key) => setRole(key as InvitableRole)}
      >
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {roles.map((option) => (
            <SelectItem key={option} id={option}>
              {ROLE_LABELS[option]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldDescription>{ROLE_DESCRIPTIONS[role]}</FieldDescription>
    </Field>
  )
}

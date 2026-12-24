"use client"

import { useId } from "react"

import type { CircleMember } from "@/features/circles/types/circle"
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"

import type { Person } from "../types/person"

const NO_ACCOUNT = "none"

export function PersonFields({
  person,
  accounts,
}: {
  person?: Person
  /** Members no other person is linked to. */
  accounts: CircleMember[]
}) {
  const nameId = useId()
  const accountId = useId()

  return (
    <>
      <Field>
        <FieldLabel htmlFor={nameId}>Nama</FieldLabel>
        <Input
          id={nameId}
          name="name"
          defaultValue={person?.fullName}
          autoComplete="off"
          maxLength={160}
          autoFocus
          required
        />
      </Field>
      <Field>
        <FieldLabel id={accountId}>Akaun</FieldLabel>
        <Select
          name="account"
          className="w-full"
          aria-labelledby={accountId}
          defaultValue={person?.linkedUserId ?? NO_ACCOUNT}
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem id={NO_ACCOUNT}>Tiada akaun</SelectItem>
            {accounts.map((member) => (
              <SelectItem key={member.userId} id={member.userId}>
                {member.displayName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FieldDescription>
          Pilih hanya jika orang yang dijaga ini juga ahli circle.
        </FieldDescription>
      </Field>
    </>
  )
}

export function readPersonFields(form: FormData) {
  const account = String(form.get("account"))
  return {
    name: String(form.get("name")),
    linkedUserId: account === NO_ACCOUNT ? null : account,
  }
}

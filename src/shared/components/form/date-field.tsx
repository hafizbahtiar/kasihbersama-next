"use client"

import { useId } from "react"

import { Field, FieldLabel } from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"

export function DateField({
  label,
  name,
  defaultValue,
  min = "2000-01-01",
  max = "2099-12-31",
  required,
}: {
  label: string
  name: string
  defaultValue?: string | null
  min?: string
  max?: string
  required?: boolean
}) {
  const id = useId()

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        name={name}
        type="date"
        min={min}
        max={max}
        defaultValue={defaultValue ?? undefined}
        required={required}
      />
    </Field>
  )
}

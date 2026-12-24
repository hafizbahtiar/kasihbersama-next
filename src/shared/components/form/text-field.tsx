"use client"

import { useId, type ComponentProps } from "react"

import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"

export function TextField({
  label,
  description,
  ...props
}: Omit<ComponentProps<typeof Input>, "id"> & {
  label: string
  description?: string
}) {
  const id = useId()

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input id={id} autoComplete="off" {...props} />
      {description ? <FieldDescription>{description}</FieldDescription> : null}
    </Field>
  )
}

"use client"

import { useId, type ComponentProps } from "react"

import { Field, FieldLabel } from "@/shared/components/ui/field"
import { Textarea } from "@/shared/components/ui/textarea"

/** Several lines. Grows with what is typed. */
export function NotesField({
  label,
  ...props
}: Omit<ComponentProps<typeof Textarea>, "id"> & { label: string }) {
  const id = useId()

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea id={id} {...props} />
    </Field>
  )
}

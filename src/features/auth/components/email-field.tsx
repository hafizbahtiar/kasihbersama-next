import { useId } from "react"

import { Field, FieldLabel } from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"

export function EmailField({
  label = "E-mel",
  defaultValue,
}: {
  label?: string
  defaultValue?: string
}) {
  const id = useId()

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={defaultValue}
        required
        size="xl"
      />
    </Field>
  )
}

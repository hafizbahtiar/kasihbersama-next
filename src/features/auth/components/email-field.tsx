import { useId } from "react"

import { Field, FieldLabel } from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"

export function EmailField({ defaultValue }: { defaultValue?: string }) {
  const id = useId()

  return (
    <Field>
      <FieldLabel htmlFor={id}>E-mel</FieldLabel>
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

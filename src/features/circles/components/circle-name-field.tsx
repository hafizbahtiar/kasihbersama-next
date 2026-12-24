import { useId } from "react"

import { Field, FieldLabel } from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"

export function CircleNameField({ defaultValue }: { defaultValue?: string }) {
  const id = useId()

  return (
    <Field>
      <FieldLabel htmlFor={id}>Nama circle</FieldLabel>
      <Input
        id={id}
        name="name"
        defaultValue={defaultValue}
        placeholder="Keluarga Haji Omar"
        maxLength={60}
        autoFocus
        required
      />
    </Field>
  )
}

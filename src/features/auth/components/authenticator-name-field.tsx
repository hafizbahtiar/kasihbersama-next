import { useId } from "react"

import { Field, FieldLabel } from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"

import { MAX_AUTHENTICATOR_NAME } from "../types/second-step"

export function AuthenticatorNameField() {
  const id = useId()

  return (
    <Field>
      <FieldLabel htmlFor={id}>Nama peranti</FieldLabel>
      <Input
        id={id}
        name="name"
        placeholder="Telefon saya"
        autoComplete="off"
        maxLength={MAX_AUTHENTICATOR_NAME}
        required
        size="xl"
      />
    </Field>
  )
}

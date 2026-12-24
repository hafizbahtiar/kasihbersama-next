import { useId } from "react"

import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"

export function SecondStepCodeField({
  name = "code",
  isBackup = false,
  description,
  label = isBackup ? "Kod sandaran" : "Kod 6 digit daripada aplikasi",
}: {
  name?: string
  /** Takes letters too. */
  isBackup?: boolean
  label?: string
  description?: string
}) {
  const id = useId()

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        name={name}
        inputMode={isBackup ? "text" : "numeric"}
        autoComplete={isBackup ? "off" : "one-time-code"}
        autoCapitalize="characters"
        spellCheck="false"
        maxLength={30}
        required
        size="xl"
      />
      {description ? <FieldDescription>{description}</FieldDescription> : null}
    </Field>
  )
}

"use client"

import { useId, useState, type ReactNode } from "react"
import { EyeIcon, EyeOffIcon } from "lucide-react"

import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/shared/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/shared/components/ui/input-group"

import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "../types/auth"

type PasswordFieldProps = {
  name?: string
  label?: string
  /** Choosing a new password: states the length rule and enforces it. */
  isNew?: boolean
  /** Shown across from the label, such as the forgot-password link. */
  aside?: ReactNode
}

export function PasswordField({
  name = "password",
  label = "Kata laluan",
  isNew = false,
  aside,
}: PasswordFieldProps) {
  const id = useId()
  const ruleId = useId()
  const [isVisible, setIsVisible] = useState(false)

  return (
    <Field>
      <div className="flex items-center justify-between gap-4">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {aside}
      </div>
      <InputGroup size="xl">
        <InputGroupInput
          id={id}
          name={name}
          type={isVisible ? "text" : "password"}
          autoComplete={isNew ? "new-password" : "current-password"}
          minLength={isNew ? MIN_PASSWORD_LENGTH : undefined}
          maxLength={MAX_PASSWORD_LENGTH}
          aria-describedby={isNew ? ruleId : undefined}
          required
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-sm"
            aria-label={
              isVisible ? "Sembunyikan kata laluan" : "Tunjukkan kata laluan"
            }
            onPress={() => setIsVisible((current) => !current)}
          >
            {isVisible ? <EyeOffIcon /> : <EyeIcon />}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      {isNew ? (
        <FieldDescription id={ruleId}>
          Sekurang-kurangnya {MIN_PASSWORD_LENGTH} aksara. Beberapa perkataan
          rawak lebih selamat daripada nama atau tarikh.
        </FieldDescription>
      ) : null}
    </Field>
  )
}

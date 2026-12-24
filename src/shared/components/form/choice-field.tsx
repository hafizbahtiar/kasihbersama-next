"use client"

import { useId } from "react"

import { Field, FieldLabel } from "@/shared/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"

export function ChoiceField({
  label,
  name,
  defaultValue,
  options,
  onChange,
}: {
  label: string
  name: string
  defaultValue: string
  options: { value: string; label: string }[]
  onChange?: (value: string) => void
}) {
  const labelId = useId()

  return (
    <Field>
      <FieldLabel id={labelId}>{label}</FieldLabel>
      <Select
        name={name}
        className="w-full"
        aria-labelledby={labelId}
        defaultValue={defaultValue}
        onChange={(value) => onChange?.(String(value))}
      >
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} id={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}

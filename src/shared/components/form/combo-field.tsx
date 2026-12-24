"use client"

import { useId } from "react"

import {
  Combobox,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/shared/components/ui/combobox"
import { Field, FieldLabel } from "@/shared/components/ui/field"

/** A list to pick from or search. Something not on it can be typed. */
export function ComboField({
  label,
  name,
  options,
  defaultValue,
  onChange,
  placeholder,
  maxLength,
}: {
  label: string
  name: string
  options: string[]
  defaultValue?: string
  onChange?: (text: string) => void
  placeholder?: string
  maxLength?: number
}) {
  const id = useId()

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Combobox
        id={id}
        name={name}
        className="w-full"
        aria-label={label}
        allowsCustomValue
        menuTrigger="focus"
        defaultInputValue={defaultValue}
        onInputChange={onChange}
      >
        <ComboboxInput
          className="w-full"
          placeholder={placeholder}
          maxLength={maxLength}
        />
        <ComboboxContent>
          <ComboboxList>
            {options.map((option) => (
              <ComboboxItem key={option} id={option}>
                {option}
              </ComboboxItem>
            ))}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </Field>
  )
}

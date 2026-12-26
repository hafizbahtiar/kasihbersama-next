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

/** So a phone number is found with or without its dash. */
const bare = (text: string) => text.toLowerCase().replace(/[\s-]/g, "")

/** Picks one from a long list by typing. Sends its value, or "" for none. */
export function SearchField({
  label,
  name,
  options,
  defaultValue,
  placeholder,
}: {
  label: string
  name: string
  options: { value: string; label: string }[]
  defaultValue?: string
  placeholder?: string
}) {
  const id = useId()

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Combobox
        id={id}
        name={name}
        formValue="key"
        className="w-full"
        aria-label={label}
        menuTrigger="focus"
        defaultFilter={(text, typed) => bare(text).includes(bare(typed))}
        defaultSelectedKey={defaultValue}
      >
        <ComboboxInput className="w-full" placeholder={placeholder} />
        <ComboboxContent>
          <ComboboxList>
            {options.map((option) => (
              <ComboboxItem
                key={option.value}
                id={option.value}
                textValue={option.label}
              >
                {option.label}
              </ComboboxItem>
            ))}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </Field>
  )
}

"use client"

import type { ChangeEvent, ComponentProps } from "react"

import { TextField } from "@/shared/components/form/text-field"
import { formatPhone } from "@/shared/lib/format-phone"

/** Every phone number is typed here: the dash and space come by themselves. */
export function PhoneField({
  defaultValue,
  name = "phone",
  ...props
}: Pick<
  ComponentProps<typeof TextField>,
  "label" | "name" | "autoComplete" | "description"
> & { defaultValue?: string | null }) {
  return (
    <TextField
      {...props}
      name={name}
      type="tel"
      defaultValue={formatPhone(defaultValue ?? "")}
      onChange={format}
      placeholder="012-345 6789"
      maxLength={25}
    />
  )
}

/** Keeps the cursor after the same digit, so the middle can be corrected. */
function format({ currentTarget: input }: ChangeEvent<HTMLInputElement>) {
  const isMark = /[^\d+]/g
  const before = input.value
    .slice(0, input.selectionStart ?? undefined)
    .replace(isMark, "").length
  const text = formatPhone(input.value)
  if (text === input.value) {
    return
  }
  let end = 0
  for (let seen = 0; seen < before && end < text.length; end++) {
    seen += /[\d+]/.test(text[end]) ? 1 : 0
  }
  input.value = text
  input.setSelectionRange(end, end)
}

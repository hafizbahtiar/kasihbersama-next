import { ChoiceField } from "@/shared/components/form/choice-field"

import type { Person } from "../types/person"

const EVERYONE = "everyone"

/** Who some work is for: the whole family unless someone is picked. */
export function ForWhomField({
  defaultValue,
  persons,
}: {
  defaultValue?: string | null
  persons: Person[]
}) {
  return (
    <ChoiceField
      label="Untuk siapa"
      name="person"
      defaultValue={defaultValue ?? EVERYONE}
      options={[
        { value: EVERYONE, label: "Seluruh keluarga" },
        ...persons.map(({ id, fullName }) => ({ value: id, label: fullName })),
      ]}
    />
  )
}

export function readForWhomField(form: FormData) {
  const person = String(form.get("person"))
  return person === EVERYONE ? null : person
}

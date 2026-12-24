"use client"

import { useRef, useState } from "react"

import { findPlacesAction } from "@/features/system/actions/system-actions"
import { isPostcode, STATES } from "@/features/system/lib/address"
import type { Place } from "@/features/system/types/system"
import { ChoiceField } from "@/shared/components/form/choice-field"
import { ComboField } from "@/shared/components/form/combo-field"
import { TextField } from "@/shared/components/form/text-field"
import { unwrap } from "@/shared/lib/action-result"

import type { AddressInput } from "../types/profile"

const LABELS = ["Rumah", "Rumah kedua", "Rumah ibu bapa", "Kampung", "Pejabat"]

const NONE = "none"
const STATE_OPTIONS = [
  { value: NONE, label: "Pilih negeri" },
  ...STATES.map((state) => ({ value: state, label: state })),
]

/** Typing a postcode fills in its city and state, which can still be changed. */
export function AddressFields({ address }: { address?: AddressInput }) {
  const latest = useRef("")
  const [filled, setFilled] = useState<{ postcode: string; places: Place[] }>()
  const place = filled?.places[0] ?? address

  async function fill(postcode: string) {
    latest.current = postcode
    if (!isPostcode(postcode)) {
      return
    }
    // Not found, or not reachable: they type it themselves.
    const places = await unwrap(findPlacesAction(postcode)).catch(() => [])
    if (places.length && latest.current === postcode) {
      setFilled({ postcode, places })
    }
  }

  return (
    <>
      <ComboField
        label="Nama alamat"
        name="label"
        options={LABELS}
        defaultValue={address?.label}
        placeholder="Pilih atau taip, contohnya Rumah"
        maxLength={40}
      />
      <TextField
        label="Nombor dan jalan"
        name="line"
        defaultValue={address?.line}
        placeholder="No. 5, Jalan Mawar, Taman Indah"
        autoComplete="street-address"
        maxLength={200}
        required
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Poskod"
          name="postcode"
          defaultValue={address?.postcode}
          onChange={(event) => void fill(event.target.value.trim())}
          placeholder="43000"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={5}
          required
        />
        <ComboField
          key={`city of ${filled?.postcode}`}
          label="Bandar"
          name="city"
          options={filled?.places.map(({ city }) => city) ?? []}
          defaultValue={place?.city}
          maxLength={60}
        />
      </div>
      <ChoiceField
        key={`state of ${filled?.postcode}`}
        label="Negeri"
        name="state"
        defaultValue={place?.state ?? NONE}
        options={STATE_OPTIONS}
      />
    </>
  )
}

export function readAddressFields(form: FormData): AddressInput {
  const text = (name: keyof AddressInput) => String(form.get(name))
  return {
    label: text("label"),
    line: text("line"),
    postcode: text("postcode"),
    city: text("city"),
    state: text("state") === NONE ? "" : text("state"),
  }
}

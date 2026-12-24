"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { findPlacesAction } from "@/features/system/actions/system-actions"
import { isPostcode, STATES } from "@/features/system/lib/address"
import type { Address, Place } from "@/features/system/types/system"
import { ErrorBanner } from "@/shared/components/feedback/error-banner"
import { ChoiceField } from "@/shared/components/form/choice-field"
import { ComboField } from "@/shared/components/form/combo-field"
import { TextField } from "@/shared/components/form/text-field"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent, CardFooter } from "@/shared/components/ui/card"
import { FieldGroup } from "@/shared/components/ui/field"
import { useFormGuard } from "@/shared/hooks/use-form-guard"
import { useSubmit } from "@/shared/hooks/use-submit"
import { unwrap } from "@/shared/lib/action-result"
import { messageForError } from "@/shared/lib/app-error"

import { saveAddressAction } from "../actions/profile-actions"

const NONE = "none"
const STATE_OPTIONS = [
  { value: NONE, label: "Tidak diisi" },
  ...STATES.map((state) => ({ value: state, label: state })),
]

/** Typing a postcode fills in its city and state, which can still be changed. */
export function AddressForm({ address }: { address: Address | null }) {
  const router = useRouter()
  const { submit, isSubmitting, error } = useSubmit()
  const { formRef, markSaved } = useFormGuard()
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
    <form
      method="post"
      ref={formRef}
      onSubmit={(event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        const state = String(form.get("state"))
        void submit(async () => {
          await unwrap(
            saveAddressAction({
              line: String(form.get("line")),
              postcode: String(form.get("postcode")),
              city: String(form.get("city")),
              state: state === NONE ? "" : state,
            })
          )
          markSaved()
          toast.success("Alamat disimpan.")
          router.refresh()
        })
      }}
    >
      <Card>
        <CardContent>
          <FieldGroup>
            {error ? (
              <ErrorBanner
                title="Tidak disimpan"
                message={messageForError(error)}
              />
            ) : null}
            <TextField
              label="Nombor rumah dan jalan"
              name="line"
              defaultValue={address?.line}
              placeholder="No. 5, Jalan Mawar, Taman Indah"
              autoComplete="street-address"
              maxLength={200}
            />
            <div className="grid gap-4 sm:grid-cols-3">
              <TextField
                label="Poskod"
                name="postcode"
                defaultValue={address?.postcode}
                onChange={(event) => void fill(event.target.value.trim())}
                placeholder="43000"
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={5}
              />
              <ComboField
                key={`city of ${filled?.postcode}`}
                label="Bandar"
                name="city"
                options={filled?.places.map(({ city }) => city) ?? []}
                defaultValue={place?.city}
                maxLength={60}
              />
              <ChoiceField
                key={`state of ${filled?.postcode}`}
                label="Negeri"
                name="state"
                defaultValue={place?.state ?? NONE}
                options={STATE_OPTIONS}
              />
            </div>
          </FieldGroup>
        </CardContent>
        <CardFooter className="justify-end">
          <Button type="submit" isDisabled={isSubmitting}>
            Simpan
          </Button>
        </CardFooter>
      </Card>
    </form>
  )
}

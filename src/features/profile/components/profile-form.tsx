"use client"

import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { ErrorBanner } from "@/shared/components/feedback/error-banner"
import { DateField } from "@/shared/components/form/date-field"
import { TextField } from "@/shared/components/form/text-field"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent, CardFooter } from "@/shared/components/ui/card"
import { FieldGroup } from "@/shared/components/ui/field"
import { useFormGuard } from "@/shared/hooks/use-form-guard"
import { useSubmit } from "@/shared/hooks/use-submit"
import { unwrap } from "@/shared/lib/action-result"
import { messageForError } from "@/shared/lib/app-error"
import { inMalaysia } from "@/shared/lib/format-date"

import { saveProfileAction } from "../actions/profile-actions"
import type { Profile } from "../types/profile"

export function ProfileForm({ profile }: { profile: Profile }) {
  const router = useRouter()
  const { submit, isSubmitting, error } = useSubmit()
  const { formRef, markSaved } = useFormGuard()

  return (
    <form
      method="post"
      ref={formRef}
      onSubmit={(event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        void submit(async () => {
          await unwrap(
            saveProfileAction({
              displayName: String(form.get("displayName")),
              phone: String(form.get("phone")),
              birthDate: String(form.get("birthDate")),
            })
          )
          markSaved()
          toast.success("Profil disimpan.")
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
              label="Nama"
              name="displayName"
              defaultValue={profile.displayName}
              autoComplete="name"
              maxLength={120}
              required
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Telefon (pilihan)"
                name="phone"
                type="tel"
                defaultValue={profile.phone ?? undefined}
                placeholder="012-345 6789"
                autoComplete="tel"
                maxLength={25}
              />
              <DateField
                label="Tarikh lahir (pilihan)"
                name="birthDate"
                defaultValue={profile.birthDate}
                min="1900-01-01"
                max={inMalaysia(new Date()).day}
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

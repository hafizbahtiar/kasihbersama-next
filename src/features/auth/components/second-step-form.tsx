"use client"

import { useState, type FormEvent } from "react"

import { Button } from "@/shared/components/ui/button"
import { FieldGroup } from "@/shared/components/ui/field"
import { useSubmit } from "@/shared/hooks/use-submit"
import { unwrap } from "@/shared/lib/action-result"

import { confirmSecondStepAction } from "../actions/second-step-actions"
import { openAsNewSession, pathAfterLogin } from "../lib/redirect"
import { AuthCard } from "./auth-card"
import { FormError } from "./form-error"
import { LogoutButton } from "./logout-button"
import { SecondStepCodeField } from "./second-step-code-field"

export function SecondStepForm() {
  const { submit, isSubmitting, error } = useSubmit()
  const [isBackup, setIsBackup] = useState(false)

  function onConfirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const code = String(new FormData(event.currentTarget).get("code"))
    void submit(async () => {
      await unwrap(confirmSecondStepAction(code))
      openAsNewSession(pathAfterLogin(window.location.search))
    })
  }

  return (
    <AuthCard
      title="Pengesahan dua langkah"
      description={
        isBackup
          ? "Isi salah satu kod sandaran yang anda simpan. Setiap kod hanya boleh digunakan sekali."
          : "Buka aplikasi pengesah pada telefon anda, dan isi kod untuk Kasih Bersama."
      }
      footer={<LogoutButton />}
    >
      <form method="post" onSubmit={onConfirm}>
        <FieldGroup>
          <FormError title="Tidak dapat mengesahkan" error={error} />
          {/* The key empties the field when switching between the two. */}
          <SecondStepCodeField key={String(isBackup)} isBackup={isBackup} />
          <Button type="submit" size="xl" isDisabled={isSubmitting}>
            {isSubmitting ? "Mengesahkan..." : "Sahkan"}
          </Button>
          <Button
            variant="ghost"
            onPress={() => setIsBackup((current) => !current)}
          >
            {isBackup ? "Guna kod daripada aplikasi" : "Guna kod sandaran"}
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  )
}

"use client"

import { useState, type FormEvent } from "react"

import { TextLink } from "@/shared/components/navigation/text-link"
import { Button, LinkButton } from "@/shared/components/ui/button"
import { FieldGroup } from "@/shared/components/ui/field"
import { useSubmit } from "@/shared/hooks/use-submit"
import { unwrap } from "@/shared/lib/action-result"

import { resetPasswordAction } from "../actions/auth-actions"
import { useLinkToken } from "../hooks/use-link-token"
import { AuthCard } from "./auth-card"
import { FormError } from "./form-error"
import { PasswordField } from "./password-field"

export function ResetPasswordForm() {
  const token = useLinkToken()
  const { submit, isSubmitting, error } = useSubmit()
  const [isDone, setIsDone] = useState(false)

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const password = String(new FormData(event.currentTarget).get("password"))
    void submit(async () => {
      await unwrap(resetPasswordAction(token ?? "", password))
      setIsDone(true)
    })
  }

  if (isDone) {
    return (
      <AuthCard
        title="Kata laluan ditukar"
        description="Semua peranti sudah dilog keluar, dan passkey anda dibuang. Log masuk dengan kata laluan baharu, kemudian tambah passkey semula jika perlu."
      >
        <LinkButton href="/login" size="xl" className="w-full">
          Log masuk
        </LinkButton>
      </AuthCard>
    )
  }

  if (token === "") {
    return (
      <AuthCard
        title="Pautan tidak lengkap"
        description="Buka pautan terus daripada e-mel anda, atau minta pautan baharu."
        footer={
          <TextLink href="/forgot-password">Minta pautan baharu</TextLink>
        }
      />
    )
  }

  return (
    <AuthCard
      title="Pilih kata laluan baharu"
      footer={
        <p className="text-center">
          <TextLink href="/forgot-password">Minta pautan baharu</TextLink> atau{" "}
          <TextLink href="/login">log masuk</TextLink>
        </p>
      }
    >
      <form method="post" onSubmit={onSubmit}>
        <FieldGroup>
          <FormError title="Kata laluan tidak ditukar" error={error} />
          <PasswordField label="Kata laluan baharu" isNew />
          <Button type="submit" size="xl" isDisabled={isSubmitting || !token}>
            {isSubmitting ? "Menyimpan..." : "Tukar kata laluan"}
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  )
}

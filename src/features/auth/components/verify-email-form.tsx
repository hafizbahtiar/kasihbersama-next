"use client"

import { useState, type FormEvent } from "react"

import { TextLink } from "@/shared/components/navigation/text-link"
import { Button, LinkButton } from "@/shared/components/ui/button"
import { FieldGroup } from "@/shared/components/ui/field"
import { useSubmit } from "@/shared/hooks/use-submit"
import { unwrap } from "@/shared/lib/action-result"

import { verifyEmailAction } from "../actions/auth-actions"
import { useLinkToken } from "../hooks/use-link-token"
import { AuthCard } from "./auth-card"
import { FormError } from "./form-error"
import { PasswordField } from "./password-field"

/**
 * A press, not an automatic request: the link works once, and mail scanners
 * that open links would spend it before the person does.
 */
export function VerifyEmailForm() {
  const token = useLinkToken()
  const { submit, isSubmitting, error } = useSubmit()
  const [isDone, setIsDone] = useState(false)

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const password = String(new FormData(event.currentTarget).get("password"))
    void submit(async () => {
      await unwrap(verifyEmailAction(token ?? "", password))
      setIsDone(true)
    })
  }

  if (isDone) {
    return (
      <AuthCard
        title="E-mel disahkan"
        description="Akaun anda sedia digunakan."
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
        description="Buka pautan terus daripada e-mel pengesahan. Untuk pautan baharu, log masuk dan tekan hantar semula."
        footer={<TextLink href="/login">Log masuk</TextLink>}
      />
    )
  }

  return (
    <AuthCard
      title="Sahkan e-mel anda"
      description="Masukkan kata laluan yang anda pilih semasa mendaftar."
      footer={
        <p className="text-center">
          Lupa, atau bukan anda yang mendaftar?{" "}
          <TextLink href="/forgot-password">Pilih kata laluan baharu</TextLink>.
          Sudah disahkan? <TextLink href="/login">Log masuk</TextLink>
        </p>
      }
    >
      <form method="post" onSubmit={onSubmit}>
        <FieldGroup>
          <FormError title="E-mel tidak disahkan" error={error} />
          <PasswordField />
          <Button type="submit" size="xl" isDisabled={isSubmitting || !token}>
            {isSubmitting ? "Mengesahkan..." : "Sahkan e-mel"}
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  )
}

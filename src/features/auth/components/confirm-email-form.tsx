"use client"

import { useState, type FormEvent } from "react"

import { TextLink } from "@/shared/components/navigation/text-link"
import { Button, LinkButton } from "@/shared/components/ui/button"
import { FieldGroup } from "@/shared/components/ui/field"
import { useSubmit } from "@/shared/hooks/use-submit"
import { unwrap } from "@/shared/lib/action-result"

import { confirmEmailAction } from "../actions/account-actions"
import { useLinkToken } from "../hooks/use-link-token"
import { AuthCard } from "./auth-card"
import { FormError } from "./form-error"
import { PasswordField } from "./password-field"

/** A press, as in `VerifyEmailForm`. It works on any device, signed in or not. */
export function ConfirmEmailForm() {
  const token = useLinkToken()
  const { submit, isSubmitting, error } = useSubmit()
  const [isDone, setIsDone] = useState(false)

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const password = String(new FormData(event.currentTarget).get("password"))
    void submit(async () => {
      await unwrap(confirmEmailAction(token ?? "", password))
      setIsDone(true)
    })
  }

  if (isDone) {
    return (
      <AuthCard
        title="E-mel ditukar"
        description="Guna e-mel baharu anda pada log masuk seterusnya."
      >
        <LinkButton href="/security" size="xl" className="w-full">
          Teruskan
        </LinkButton>
      </AuthCard>
    )
  }

  if (token === "") {
    return (
      <AuthCard
        title="Pautan tidak lengkap"
        description="Buka pautan terus daripada e-mel anda, atau minta pautan baharu di halaman Keselamatan."
        footer={<TextLink href="/security">Keselamatan</TextLink>}
      />
    )
  }

  return (
    <AuthCard
      title="Sahkan e-mel baharu"
      description="Masukkan kata laluan akaun anda. Jika bukan anda yang memintanya, tutup halaman ini."
    >
      <form method="post" onSubmit={onSubmit}>
        <FieldGroup>
          <FormError title="E-mel tidak ditukar" error={error} />
          <PasswordField />
          <Button type="submit" size="xl" isDisabled={isSubmitting || !token}>
            {isSubmitting ? "Mengesahkan..." : "Tukar e-mel"}
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  )
}

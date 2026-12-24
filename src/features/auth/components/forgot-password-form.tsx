"use client"

import { useState, type FormEvent } from "react"

import { TextLink } from "@/shared/components/navigation/text-link"
import { Button } from "@/shared/components/ui/button"
import { FieldGroup } from "@/shared/components/ui/field"
import { useSubmit } from "@/shared/hooks/use-submit"
import { unwrap } from "@/shared/lib/action-result"

import { forgotPasswordAction } from "../actions/auth-actions"
import { AuthCard } from "./auth-card"
import { EmailField } from "./email-field"
import { FormError } from "./form-error"

export function ForgotPasswordForm() {
  const { submit, isSubmitting, error } = useSubmit()
  const [isSent, setIsSent] = useState(false)
  const footer = <TextLink href="/login">Kembali ke log masuk</TextLink>

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const email = String(new FormData(event.currentTarget).get("email"))
    void submit(async () => {
      await unwrap(forgotPasswordAction(email))
      setIsSent(true)
    })
  }

  if (isSent) {
    return (
      <AuthCard
        title="Semak e-mel anda"
        description="Jika e-mel itu berdaftar, pautan untuk memilih kata laluan baharu akan sampai sebentar lagi. Jika tidak, guna pautan terakhir yang anda terima dalam sejam ini, atau cuba lagi selepas beberapa minit."
        footer={footer}
      />
    )
  }

  return (
    <AuthCard
      title="Lupa kata laluan"
      description="Kami akan menghantar pautan untuk memilih kata laluan baharu."
      footer={footer}
    >
      <form method="post" onSubmit={onSubmit}>
        <FieldGroup>
          <FormError title="Pautan tidak dihantar" error={error} />
          <EmailField />
          <Button type="submit" size="xl" isDisabled={isSubmitting}>
            {isSubmitting ? "Menghantar..." : "Hantar pautan"}
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  )
}

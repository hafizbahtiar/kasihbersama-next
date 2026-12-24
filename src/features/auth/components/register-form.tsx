"use client"

import { useId, useState, type FormEvent } from "react"

import { TextLink } from "@/shared/components/navigation/text-link"
import { Button } from "@/shared/components/ui/button"
import { Checkbox } from "@/shared/components/ui/checkbox"
import { Field, FieldGroup, FieldLabel } from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"
import { useSubmit } from "@/shared/hooks/use-submit"
import { unwrap } from "@/shared/lib/action-result"

import { registerAction } from "../actions/auth-actions"
import { AuthCard } from "./auth-card"
import { AuthSwitchLink } from "./auth-switch-link"
import { EmailField } from "./email-field"
import { FormError } from "./form-error"
import { PasswordField } from "./password-field"
import { ResendVerificationButton } from "./resend-verification-button"

export function RegisterForm() {
  const { submit, isSubmitting, error } = useSubmit()
  const nameId = useId()
  const termsId = useId()
  const [registered, setRegistered] = useState<{
    email: string
    isEmailSent: boolean
  }>()

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get("email"))
    void submit(async () => {
      const isEmailSent = await unwrap(
        registerAction({
          displayName: String(form.get("name")),
          email,
          password: String(form.get("password")),
        })
      )
      setRegistered({ email, isEmailSent })
    })
  }

  if (registered) {
    return (
      <AuthCard
        title={
          registered.isEmailSent ? "Semak e-mel anda" : "E-mel gagal dihantar"
        }
        description={
          registered.isEmailSent
            ? `Kami menghantar e-mel ke ${registered.email}. Buka pautan di dalamnya untuk meneruskan.`
            : `E-mel untuk meneruskan tidak sampai ke ${registered.email}. Tunggu beberapa minit, kemudian hantar semula.`
        }
        footer={<AuthSwitchLink href="/login">Log masuk</AuthSwitchLink>}
      >
        <ResendVerificationButton email={registered.email} />
      </AuthCard>
    )
  }

  return (
    <AuthCard
      title="Daftar akaun"
      description="Mula mengurus hal keluarga bersama-sama."
      footer={
        <>
          Sudah ada akaun?{" "}
          <AuthSwitchLink href="/login">Log masuk</AuthSwitchLink>
        </>
      }
    >
      <form method="post" onSubmit={onSubmit}>
        <FieldGroup>
          <FormError title="Akaun tidak didaftarkan" error={error} />
          <Field>
            <FieldLabel htmlFor={nameId}>Nama</FieldLabel>
            <Input
              id={nameId}
              name="name"
              autoComplete="name"
              required
              size="xl"
            />
          </Field>
          <EmailField />
          <PasswordField isNew />
          <Field orientation="horizontal">
            <Checkbox id={termsId} name="terms" isRequired />
            <FieldLabel htmlFor={termsId} className="block font-normal">
              Saya bersetuju dengan{" "}
              <TextLink href="/terms" target="_blank">
                terma penggunaan
              </TextLink>{" "}
              dan{" "}
              <TextLink href="/privacy" target="_blank">
                dasar privasi
              </TextLink>
              .
            </FieldLabel>
          </Field>
          <Button type="submit" size="xl" isDisabled={isSubmitting}>
            {isSubmitting ? "Mendaftar..." : "Daftar"}
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  )
}

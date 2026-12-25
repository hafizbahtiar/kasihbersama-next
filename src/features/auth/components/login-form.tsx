"use client"

import { useState, type FormEvent } from "react"

import { TextLink } from "@/shared/components/navigation/text-link"
import { Button } from "@/shared/components/ui/button"
import { FieldGroup } from "@/shared/components/ui/field"
import { useSubmit } from "@/shared/hooks/use-submit"
import { unwrap } from "@/shared/lib/action-result"
import { AppError } from "@/shared/lib/app-error"

import { loginAction } from "../actions/auth-actions"
import { loginWithPasskey } from "../lib/browser-passkey"
import { openAsNewSession, pathAfterLogin } from "../lib/redirect"
import { AuthCard } from "./auth-card"
import { AuthSwitchLink } from "./auth-switch-link"
import { EmailField } from "./email-field"
import { FormError } from "./form-error"
import { useLoginIntro } from "./login-intro"
import { PasskeyLoginButton } from "./passkey-login-button"
import { PasswordField } from "./password-field"
import { ResendVerificationButton } from "./resend-verification-button"

export function LoginForm() {
  const { submit, isSubmitting, error } = useSubmit()
  const [email, setEmail] = useState("")
  const playIntro = useLoginIntro()

  function goOn({ owesSecondStep }: { owesSecondStep: boolean }) {
    if (owesSecondStep) {
      openAsNewSession(pathAfterLogin(window.location.search))
    } else {
      playIntro()
    }
  }

  function onLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const address = String(form.get("email"))
    setEmail(address)
    void submit(async () => {
      goOn(await unwrap(loginAction(address, String(form.get("password")))))
    })
  }

  // It may be unverified: the server does not say, as that reveals an account.
  const isRefused =
    error instanceof AppError && error.code === "auth.credentials.invalid"

  return (
    <AuthCard
      title="Selamat kembali"
      description="Log masuk ke akaun anda."
      footer={
        <>
          Belum ada akaun?{" "}
          <AuthSwitchLink href="/register">Daftar</AuthSwitchLink>
        </>
      }
    >
      <form method="post" onSubmit={onLogin}>
        <FieldGroup>
          <FormError title="Tidak dapat log masuk" error={error} />
          {isRefused ? <ResendVerificationButton email={email} /> : null}
          <EmailField defaultValue={email} />
          <PasswordField
            aside={
              <TextLink href="/forgot-password" className="text-sm">
                Lupa kata laluan?
              </TextLink>
            }
          />
          <Button type="submit" size="xl" isDisabled={isSubmitting}>
            {isSubmitting ? "Log masuk..." : "Log masuk"}
          </Button>
          <PasskeyLoginButton
            isDisabled={isSubmitting}
            onPress={() =>
              void submit(async () => goOn(await loginWithPasskey()))
            }
          />
        </FieldGroup>
      </form>
    </AuthCard>
  )
}

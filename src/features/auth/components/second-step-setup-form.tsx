"use client"

import type { FormEvent, ReactNode } from "react"

import { Button } from "@/shared/components/ui/button"
import { FieldGroup } from "@/shared/components/ui/field"
import { useFormGuard } from "@/shared/hooks/use-form-guard"
import { useSubmit } from "@/shared/hooks/use-submit"
import { unwrap } from "@/shared/lib/action-result"

import {
  addAuthenticatorAction,
  finishSecondStepSetupAction,
  turnOnSecondStepAction,
} from "../actions/second-step-actions"
import { openAsNewSession } from "../lib/redirect"
import type { SecondStepSetup } from "../types/second-step"
import { AuthCard } from "./auth-card"
import { AuthenticatorNameField } from "./authenticator-name-field"
import { BackupCodes } from "./backup-codes"
import { FormError } from "./form-error"
import { useLoginIntro } from "./login-intro"
import { LogoutButton } from "./logout-button"
import { PasswordField } from "./password-field"
import { SecondStepCodeField } from "./second-step-code-field"

/**
 * - `required`: a super admin's first login, right after the password
 * - `optional`: someone signed in turns the second step on
 * - `another`: it is on, and they connect one more device
 */
type Purpose = "required" | "optional" | "another"

const TEXTS: Record<Purpose, { title: string; description: string }> = {
  required: {
    title: "Lindungi akaun anda",
    description:
      "Akaun super admin memerlukan kod daripada telefon anda setiap kali log masuk. Sediakan sekali sahaja.",
  },
  optional: {
    title: "Lindungi akaun anda",
    description:
      "Selepas ini, setiap log masuk memerlukan kata laluan dan kod daripada telefon anda.",
  },
  another: {
    title: "Tambah peranti",
    description:
      "Selepas ini, kod daripada mana-mana peranti anda boleh digunakan untuk log masuk.",
  },
}

type SecondStepSetupFormProps = {
  setup: SecondStepSetup
  /** Drawn on the server, so the browser need not load the QR library. */
  qrCode: ReactNode
  purpose: Purpose
}

export function SecondStepSetupForm({
  setup,
  qrCode,
  purpose,
}: SecondStepSetupFormProps) {
  const { submit, isSubmitting, error } = useSubmit()
  const playIntro = useLoginIntro()
  const { formRef, markSaved } = useFormGuard()

  function onFinish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const read = (field: string) => String(form.get(field))
    const input = {
      name: read("name"),
      sealed: setup.sealed,
      code: read("code"),
    }
    void submit(async () => {
      if (purpose === "required") {
        await unwrap(finishSecondStepSetupAction(input))
        markSaved()
        playIntro()
        return
      }
      await unwrap(
        purpose === "optional"
          ? turnOnSecondStepAction(read("password"), input)
          : addAuthenticatorAction(read("password"), input, read("currentCode"))
      )
      markSaved()
      openAsNewSession("/security?tab=two-step")
    })
  }

  return (
    <AuthCard
      {...TEXTS[purpose]}
      footer={purpose === "required" ? <LogoutButton /> : undefined}
    >
      <form method="post" ref={formRef} onSubmit={onFinish}>
        <ol className="list-decimal space-y-8 pl-5 marker:font-semibold">
          <li className="space-y-3">
            <p className="font-medium">
              Imbas kod ini dengan aplikasi pengesah, seperti Google
              Authenticator.
            </p>
            {qrCode}
            <p className="text-sm text-muted-foreground">
              Pada telefon yang sama?{" "}
              <a
                href={setup.uri}
                className="font-medium text-foreground underline underline-offset-4"
              >
                Buka aplikasi pengesah
              </a>
              , atau taip kunci ini:
            </p>
            <code className="block font-mono text-sm break-all">
              {setup.secret}
            </code>
          </li>
          {setup.backupCodes.length ? (
            <li className="space-y-3">
              <p className="font-medium">
                Simpan kod sandaran ini di tempat selamat, bukan pada telefon
                yang sama.
              </p>
              <BackupCodes codes={setup.backupCodes} />
            </li>
          ) : null}
          <li>
            <FieldGroup>
              <p className="font-medium">
                Namakan peranti ini, dan isi kod yang dipaparkan oleh aplikasi
                itu.
              </p>
              <FormError title="Tidak dapat disambungkan" error={error} />
              <AuthenticatorNameField />
              <SecondStepCodeField
                label={
                  purpose === "another"
                    ? "Kod 6 digit daripada peranti baharu"
                    : undefined
                }
              />
              {purpose === "another" ? (
                <SecondStepCodeField
                  isBackup
                  name="currentCode"
                  label="Kod daripada peranti sedia ada, atau kod sandaran"
                />
              ) : null}
              {purpose === "required" ? null : <PasswordField />}
              <Button type="submit" size="xl" isDisabled={isSubmitting}>
                {isSubmitting ? "Menyambung..." : "Selesai"}
              </Button>
            </FieldGroup>
          </li>
        </ol>
      </form>
    </AuthCard>
  )
}

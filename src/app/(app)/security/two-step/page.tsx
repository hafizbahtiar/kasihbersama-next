import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { QrCode } from "@/features/auth/components/qr-code"
import { SecondStepSetupForm } from "@/features/auth/components/second-step-setup-form"
import { getSecondStepService } from "@/features/auth/services"
import { requireUser } from "@/features/auth/services/session"
import { MAX_AUTHENTICATORS } from "@/features/auth/types/second-step"
import { BackButton } from "@/shared/components/navigation/back-button"

export const metadata: Metadata = { title: "Sambungkan aplikasi pengesah" }

export default async function ConnectAuthenticatorPage() {
  const user = await requireUser("/security/two-step")
  const service = getSecondStepService()
  const { apps } = await service.status(user)
  if (apps.length >= MAX_AUTHENTICATORS) {
    redirect("/security?tab=two-step")
  }
  const isFirst = apps.length === 0
  const setup = service.startAdding(user, isFirst)
  return (
    <>
      <BackButton href="/security?tab=two-step" />
      <SecondStepSetupForm
        purpose={isFirst ? "optional" : "another"}
        setup={setup}
        qrCode={
          <QrCode text={setup.uri} label="Kod QR untuk aplikasi pengesah" />
        }
      />
    </>
  )
}

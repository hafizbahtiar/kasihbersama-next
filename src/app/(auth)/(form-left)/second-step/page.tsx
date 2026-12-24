import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { QrCode } from "@/features/auth/components/qr-code"
import { SecondStepForm } from "@/features/auth/components/second-step-form"
import { SecondStepSetupForm } from "@/features/auth/components/second-step-setup-form"
import { pathAfterLogin } from "@/features/auth/lib/redirect"
import { getSecondStepService } from "@/features/auth/services"
import {
  findSecondStep,
  readSessionToken,
} from "@/features/auth/services/session"

export const metadata: Metadata = { title: "Pengesahan dua langkah" }

export default async function SecondStepPage({
  searchParams,
}: PageProps<"/second-step">) {
  const token = await readSessionToken()
  const pending = await findSecondStep()
  if (!token || !pending) {
    // Nothing owed. That page sends anyone signed out to the login page.
    const { next } = await searchParams
    redirect(pathAfterLogin(`?next=${encodeURIComponent(String(next ?? ""))}`))
  }
  if (pending.isSetUp) {
    return <SecondStepForm />
  }
  const setup = await getSecondStepService().startSetup(token)
  return (
    <SecondStepSetupForm
      purpose="required"
      setup={setup}
      qrCode={
        <QrCode text={setup.uri} label="Kod QR untuk aplikasi pengesah" />
      }
    />
  )
}

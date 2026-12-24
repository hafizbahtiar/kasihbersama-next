import type { Metadata } from "next"

import { SecondStepSettings } from "@/features/auth/components/second-step-settings"
import { getSecondStepService } from "@/features/auth/services"
import { requireUser } from "@/features/auth/services/session"

export const metadata: Metadata = { title: "Keselamatan" }

export default async function SecurityPage() {
  const user = await requireUser("/security")
  const status = await getSecondStepService().status(user)

  return (
    <>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        Keselamatan
      </h1>
      <SecondStepSettings {...status} isRequired={user.isSuperAdmin} />
    </>
  )
}

import type { Metadata } from "next"

import { AccountGreeting } from "@/features/auth/components/account-greeting"
import { requireUser } from "@/features/auth/services/session"
import { CircleList } from "@/features/circles/components/circle-list"
import { ReceivedInvitations } from "@/features/circles/components/received-invitations"
import { getCircleService } from "@/features/circles/services"
import { planOf } from "@/features/plans/lib/plan"

export const metadata: Metadata = { title: "Laman utama" }

export default async function HomePage() {
  const user = await requireUser("/home")
  const service = getCircleService()
  const [circles, invitations] = await Promise.all([
    service.listCircles(user),
    service.listReceivedInvitations(user),
  ])

  return (
    <div className="space-y-10">
      <AccountGreeting user={user} />
      {invitations.length ? (
        <ReceivedInvitations invitations={invitations} />
      ) : null}
      <CircleList circles={circles} limit={planOf(user).circles} />
    </div>
  )
}

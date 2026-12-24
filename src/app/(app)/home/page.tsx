import type { Metadata } from "next"

import { AccountGreeting } from "@/features/auth/components/account-greeting"
import { OtherSessions } from "@/features/auth/components/other-sessions"
import { getAuthService } from "@/features/auth/services"
import { readSessionToken, requireUser } from "@/features/auth/services/session"
import { CircleList } from "@/features/circles/components/circle-list"
import { ReceivedInvitations } from "@/features/circles/components/received-invitations"
import { getCircleService } from "@/features/circles/services"

export const metadata: Metadata = { title: "Laman utama" }

export default async function HomePage() {
  const user = await requireUser("/home")
  const service = getCircleService()
  const token = (await readSessionToken()) ?? ""
  const [circles, invitations, otherSessions] = await Promise.all([
    service.listCircles(user),
    service.listReceivedInvitations(user),
    getAuthService().countOtherSessions(user.id, token),
  ])

  return (
    <div className="space-y-10">
      <div className="space-y-4">
        <AccountGreeting user={user} />
        {otherSessions ? <OtherSessions count={otherSessions} /> : null}
      </div>
      {invitations.length ? (
        <ReceivedInvitations invitations={invitations} />
      ) : null}
      <CircleList circles={circles} />
    </div>
  )
}

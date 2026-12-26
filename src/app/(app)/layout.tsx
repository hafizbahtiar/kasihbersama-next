import { Suspense, type ReactNode } from "react"
import { cookies } from "next/headers"

import { LoginLift } from "@/features/auth/components/login-lift"
import type { AuthUser } from "@/features/auth/types/auth"
import type { CircleSummary } from "@/features/circles/types/circle"
import { getCurrentUser } from "@/features/auth/services/session"
import { getCircleService } from "@/features/circles/services"
import { planOf } from "@/features/plans/lib/plan"
import { getTaxProfileService } from "@/features/profile/services"
import { ReminderBell } from "@/features/reminders/components/reminder-bell"
import { msToTomorrow } from "@/features/reminders/lib/reminders"
import { gatherReminders } from "@/features/reminders/services"
import { AppShell } from "@/features/shell/components/app-shell"
import {
  parseSidebarWidth,
  SIDEBAR_WIDTH_COOKIE,
} from "@/features/shell/lib/sidebar-width"
import { logError } from "@/shared/lib/log-error"

async function Reminders(props: { user: AuthUser; circles: CircleSummary[] }) {
  const reminders = await gatherReminders(props.user, props.circles).catch(
    (cause) => logError("Reminders:", cause)
  )
  // An error here would replace every page, and not only the bell.
  if (!reminders) {
    return null
  }
  const now = new Date()
  return (
    <ReminderBell
      reminders={reminders}
      asOf={now.getTime()}
      staleIn={msToTomorrow(now)}
    />
  )
}

/** Only the frame. Each page calls `requireUser` for itself. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser()
  if (!user) {
    // The page inside sends them to the login page, and back here after it.
    return children
  }
  const [circles, businesses, jar] = await Promise.all([
    getCircleService().listCircles(user),
    // An error here would replace every page, and not only its links.
    getTaxProfileService()
      .listBusinesses(user)
      .catch((cause) => {
        logError("Businesses:", cause)
        return []
      }),
    cookies(),
  ])
  return (
    <AppShell
      user={{
        displayName: user.displayName,
        email: user.email,
        avatarId: user.avatarId,
        isSuperAdmin: user.isSuperAdmin,
      }}
      circles={circles.map(({ id, name, role, icon }) => ({
        id,
        name,
        role,
        icon,
      }))}
      canCreateCircle={circles.length < planOf(user).circles}
      businesses={businesses}
      canAddBusiness={businesses.length < planOf(user).businesses}
      defaultOpen={jar.get("sidebar_state")?.value !== "false"}
      headerEnd={
        // Sent after the page, which must not wait for it.
        <Suspense>
          <Reminders user={user} circles={circles} />
        </Suspense>
      }
      defaultWidth={parseSidebarWidth(jar.get(SIDEBAR_WIDTH_COOKIE)?.value)}
    >
      <LoginLift />
      {children}
    </AppShell>
  )
}

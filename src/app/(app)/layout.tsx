import type { ReactNode } from "react"
import { cookies } from "next/headers"

import { getCurrentUser } from "@/features/auth/services/session"
import { getCircleService } from "@/features/circles/services"
import { planOf } from "@/features/plans/lib/plan"
import { AppShell } from "@/features/shell/components/app-shell"
import {
  parseSidebarWidth,
  SIDEBAR_WIDTH_COOKIE,
} from "@/features/shell/lib/sidebar-width"

/** Only the frame. Each page calls `requireUser` for itself. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser()
  if (!user) {
    // The page inside sends them to the login page, and back here after it.
    return children
  }
  const [circles, jar] = await Promise.all([
    getCircleService().listCircles(user),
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
      circles={circles.map(({ id, name, role }) => ({ id, name, role }))}
      canCreateCircle={circles.length < planOf(user).circles}
      defaultOpen={jar.get("sidebar_state")?.value !== "false"}
      defaultWidth={parseSidebarWidth(jar.get(SIDEBAR_WIDTH_COOKIE)?.value)}
    >
      {children}
    </AppShell>
  )
}

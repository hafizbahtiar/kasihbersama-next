import type { ReactNode } from "react"

import { OfflineNotice } from "@/shared/components/feedback/offline-notice"

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <OfflineNotice />
      <div className="grid min-h-svh lg:grid-cols-2">{children}</div>
    </>
  )
}

import type { ReactNode } from "react"

import { AuthSplit } from "@/features/auth/components/auth-split"

export default function FormRightLayout({ children }: { children: ReactNode }) {
  return <AuthSplit formSide="right">{children}</AuthSplit>
}

import type { ReactNode } from "react"

import { AuthSplit } from "@/features/auth/components/auth-split"

export default function FormLeftLayout({ children }: { children: ReactNode }) {
  return <AuthSplit formSide="left">{children}</AuthSplit>
}

import type { ReactNode } from "react"

import { StatusChip } from "@/shared/components/feedback/status-chip"

const RESULTS = {
  testing: { tone: "attention", label: "Menguji..." },
  success: { tone: "positive", label: "Berjaya" },
  partial: { tone: "attention", label: "Sebahagian" },
  failed: { tone: "critical", label: "Gagal" },
} as const

export type TestStatus = keyof typeof RESULTS

export const TestChip = ({ status }: { status: TestStatus }) => (
  <StatusChip {...RESULTS[status]} />
)

/** How a test of a model went, and in words why. */
export function TestResult({
  status,
  children,
}: {
  status: TestStatus
  children?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <TestChip status={status} />
      <span className="min-w-0 text-muted-foreground">{children}</span>
    </div>
  )
}

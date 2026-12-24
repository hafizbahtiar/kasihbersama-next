"use client"

import { LoadError } from "@/shared/components/feedback/load-error"

export default function AppError({ retry }: { retry: () => void }) {
  return <LoadError onRetry={retry} />
}

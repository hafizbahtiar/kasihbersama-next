import { cn } from "@/shared/lib/utils"

import { BRAND_COLOR } from "./color"

/** The name as the logo writes it. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      style={BRAND_COLOR}
      className={cn(
        "text-lg font-bold tracking-tight whitespace-nowrap",
        className
      )}
    >
      Kasih Bersama
    </span>
  )
}

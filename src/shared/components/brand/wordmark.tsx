import { cn } from "@/shared/lib/utils"

/** The name as the logo writes it. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "text-lg font-bold tracking-tight whitespace-nowrap text-primary dark:text-foreground",
        className
      )}
    >
      Kasih Bersama
    </span>
  )
}

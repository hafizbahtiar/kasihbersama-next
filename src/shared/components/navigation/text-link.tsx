import Link from "next/link"
import type { ComponentProps } from "react"

import { cn } from "@/shared/lib/utils"

export function TextLink({ className, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      className={cn(
        "font-medium text-primary underline underline-offset-4 dark:text-foreground",
        className
      )}
      {...props}
    />
  )
}

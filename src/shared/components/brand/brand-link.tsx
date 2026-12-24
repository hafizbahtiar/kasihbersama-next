import Link from "next/link"

import { LogoMark } from "./logo-mark"
import { Wordmark } from "./wordmark"

export function BrandLink({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2">
      <LogoMark className="w-8" />
      <Wordmark />
    </Link>
  )
}

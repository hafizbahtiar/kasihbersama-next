import Link from "next/link"

import { BrandLink } from "@/shared/components/brand/brand-link"
import { LinkButton } from "@/shared/components/ui/button"

const LINKS = [
  { href: "/#ciri", label: "Ciri" },
  { href: "/#cara-bermula", label: "Cara bermula" },
  { href: "/#keselamatan", label: "Keselamatan" },
  { href: "/#soalan", label: "Soalan" },
]

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b bg-background">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6">
        <BrandLink />
        <nav
          aria-label="Utama"
          className="flex gap-7 text-sm text-muted-foreground max-md:hidden"
        >
          {LINKS.map(({ href, label }) => (
            <Link key={href} href={href} className="hover:text-foreground">
              {label}
            </Link>
          ))}
        </nav>
        <nav aria-label="Akaun" className="flex items-center gap-2">
          <LinkButton href="/login" variant="ghost" size="lg">
            Log masuk
          </LinkButton>
          <LinkButton
            href="/register"
            size="lg"
            className="px-3.5 max-sm:hidden"
          >
            Daftar
          </LinkButton>
        </nav>
      </div>
    </header>
  )
}

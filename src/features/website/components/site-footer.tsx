import Link from "next/link"

import { CONTACT_EMAIL } from "@/config/site"
import { BrandLink } from "@/shared/components/brand/brand-link"

const LINKS = [
  { href: "/terms", label: "Terma penggunaan" },
  { href: "/privacy", label: "Dasar privasi" },
  { href: `mailto:${CONTACT_EMAIL}`, label: CONTACT_EMAIL },
]

export function SiteFooter() {
  return (
    <footer className="border-t bg-muted/50">
      <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-x-16 gap-y-8 px-4 py-12 text-sm sm:px-6">
        <div className="space-y-3">
          <BrandLink />
          <p className="max-w-[44ch] leading-relaxed text-muted-foreground">
            Bukan alat perubatan atau perkhidmatan kecemasan. Dalam kecemasan,
            hubungi 999.
          </p>
        </div>
        <nav aria-label="Maklumat" className="flex flex-col gap-3">
          {LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="text-muted-foreground hover:text-foreground"
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  )
}

"use client"

import Link from "next/link"

import {
  tabsListVariants,
  tabsTriggerVariants,
} from "@/shared/components/ui/tabs"
import { cn } from "@/shared/lib/utils"

type LinkTab = { href: string; title: string; isCurrent: boolean }

/** Looks like tabs, but each one is a page of its own, so they are links. */
export function LinkTabs({ label, tabs }: { label: string; tabs: LinkTab[] }) {
  return (
    <nav
      aria-label={label}
      data-orientation="horizontal"
      className="group/tabs flex"
    >
      <div data-variant="default" className={tabsListVariants()}>
        {tabs.map(({ href, title, isCurrent }) => (
          <Link
            key={href}
            href={href}
            aria-current={isCurrent ? "page" : undefined}
            data-selected={isCurrent || undefined}
            className={cn(tabsTriggerVariants(), "cursor-pointer px-3")}
          >
            {title}
          </Link>
        ))}
      </div>
    </nav>
  )
}

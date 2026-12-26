"use client"

import { usePathname } from "next/navigation"

import {
  BUSINESS_PAGES,
  businessPath,
} from "@/features/profile/lib/business-pages"
import { SidebarMenu } from "@/shared/components/ui/sidebar"
import { BUSINESS_ICON, ICONS } from "@/shared/lib/icons"

import type { OpenGroup } from "../hooks/use-open-group"
import type { ShellBusiness } from "../types/shell"
import { NavGroup } from "./nav-group"

/** The reader's own businesses. */
export function BusinessNav({
  businesses,
  group: { insideId, openId, setOpen },
}: {
  businesses: ShellBusiness[]
  group: OpenGroup
}) {
  const pathname = usePathname()

  return (
    <SidebarMenu>
      {businesses.map(({ id, name, icon }) => (
        <NavGroup
          key={id}
          icon={ICONS[icon ?? BUSINESS_ICON].icon}
          title={name}
          currentHref={pathname}
          pages={BUSINESS_PAGES.map(({ slug, title }) => ({
            href: businessPath(id, slug),
            title,
          }))}
          isInside={id === insideId}
          isOpen={id === openId}
          onOpenChange={(isOpen) => setOpen(id, isOpen)}
        />
      ))}
    </SidebarMenu>
  )
}

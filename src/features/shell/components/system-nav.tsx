"use client"

import { useState } from "react"
import { usePathname } from "next/navigation"
import { DatabaseIcon, SparklesIcon } from "lucide-react"

import { SidebarMenu } from "@/shared/components/ui/sidebar"

import { NavGroup } from "./nav-group"
import { NavLink } from "./nav-link"

const DATA_PAGES = [
  { href: "/system/vehicles", title: "Katalog kenderaan" },
  { href: "/system/postcodes", title: "Poskod" },
]

/** What only super admins see. The lists they keep are grouped as "Data". */
export function SystemNav() {
  const pathname = usePathname()
  const currentHref = DATA_PAGES.find(({ href }) =>
    `${pathname}/`.startsWith(`${href}/`)
  )?.href
  const isInside = Boolean(currentHref)
  // Holds until they go in or out, when it opens or closes by itself.
  const [choice, setChoice] = useState<{ isInside: boolean; isOpen: boolean }>()

  return (
    <SidebarMenu>
      <NavGroup
        icon={DatabaseIcon}
        title="Data"
        pages={DATA_PAGES}
        currentHref={currentHref}
        isInside={isInside}
        isOpen={choice?.isInside === isInside ? choice.isOpen : isInside}
        onOpenChange={(isOpen) => setChoice({ isInside, isOpen })}
      />
      <NavLink href="/system/ai" icon={SparklesIcon} title="Model AI" />
    </SidebarMenu>
  )
}

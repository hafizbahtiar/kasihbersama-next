"use client"

import { usePathname } from "next/navigation"
import type { LucideIcon } from "lucide-react"

import {
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/shared/components/ui/sidebar"

/** A short bar on the left marks the current page. */
export const MARKED =
  "relative before:absolute before:left-0 before:h-0 before:w-0.75 before:rounded-r-full before:bg-primary before:transition-[height] data-active:before:h-5 data-active:[&>svg]:text-primary dark:data-active:[&>svg]:text-foreground"

export function NavLink({
  href,
  icon: Icon,
  title,
}: {
  href: string
  icon: LucideIcon
  title: string
}) {
  const isCurrent = usePathname() === href
  const { setOpenMobile } = useSidebar()

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        href={href}
        isActive={isCurrent}
        aria-current={isCurrent ? "page" : undefined}
        tooltip={title}
        onPress={() => setOpenMobile(false)}
        className={MARKED}
      >
        <Icon />
        <span title={title}>{title}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

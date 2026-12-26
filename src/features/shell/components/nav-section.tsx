"use client"

import type { ReactNode } from "react"
import { PlusIcon, type LucideIcon } from "lucide-react"

import {
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/shared/components/ui/sidebar"

/** A list with a "+" beside its name. It shows even while it is empty. */
export function NavSection({
  title,
  addLabel,
  icon: Icon,
  isEmpty,
  onAdd,
  children,
}: {
  title: string
  addLabel: string
  /** Stands in for the "+" when an empty list is only an icon. */
  icon: LucideIcon
  isEmpty: boolean
  /** Undefined once there is no room for another. */
  onAdd?: () => void
  children: ReactNode
}) {
  const { isMobile, state, setOpenMobile } = useSidebar()
  const add =
    onAdd &&
    (() => {
      setOpenMobile(false)
      onAdd()
    })

  return (
    <SidebarGroup>
      <SidebarGroupLabel>{title}</SidebarGroupLabel>
      {add ? (
        <SidebarGroupAction
          aria-label={addLabel}
          title={addLabel}
          onClick={add}
        >
          <PlusIcon />
        </SidebarGroupAction>
      ) : null}
      {/* As icons, the name and the button above are hidden. */}
      {add && isEmpty && state === "collapsed" && !isMobile ? (
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              aria-label={addLabel}
              tooltip={addLabel}
              onPress={add}
            >
              <Icon />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      ) : (
        children
      )}
    </SidebarGroup>
  )
}

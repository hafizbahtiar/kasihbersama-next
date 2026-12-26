"use client"

import { useState, type ReactNode } from "react"
import {
  CalendarDaysIcon,
  CarIcon,
  ChevronsUpDownIcon,
  HouseIcon,
  ReceiptTextIcon,
  StoreIcon,
  UsersRoundIcon,
} from "lucide-react"

import { CreateCircleDialog } from "@/features/circles/components/create-circle"
import { AddBusinessDialog } from "@/features/profile/components/add-business-dialog"
import { UserAvatar } from "@/shared/components/avatar/user-avatar"
import { DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/shared/components/ui/sidebar"

import { useOpenGroup } from "../hooks/use-open-group"
import type { ShellBusiness, ShellCircle, ShellUser } from "../types/shell"
import { AccountMenu } from "./account-menu"
import { BusinessNav } from "./business-nav"
import { CircleNav } from "./circle-nav"
import { NavLink } from "./nav-link"
import { NavSection } from "./nav-section"
import { SidebarLogo } from "./sidebar-logo"
import { SystemNav } from "./system-nav"

type AppSidebarProps = {
  user: ShellUser
  circles: ShellCircle[]
  canCreateCircle: boolean
  businesses: ShellBusiness[]
  canAddBusiness: boolean
  handle: ReactNode
}

export function AppSidebar({
  user,
  circles,
  canCreateCircle,
  businesses,
  canAddBusiness,
  handle,
}: AppSidebarProps) {
  const { isMobile, state } = useSidebar()
  const [isCreating, setIsCreating] = useState(false)
  const [isAdding, setIsAdding] = useState(false)
  const group = useOpenGroup(circles.length === 1 ? circles[0].id : undefined)
  const isCollapsed = state === "collapsed" && !isMobile

  return (
    <>
      <Sidebar collapsible="icon" variant="inset">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                size="lg"
                href="/home"
                aria-label="Kasih Bersama"
                // In step with the sidebar, and never centred: that would make
                // the logo jump when it starts to close.
                className="duration-200 ease-linear group-data-[collapsible=icon]:justify-start"
              >
                <SidebarLogo />
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent>
          <nav aria-label="Menu utama">
            <SidebarGroup>
              <SidebarMenu>
                <NavLink href="/home" icon={HouseIcon} title="Laman utama" />
                <NavLink
                  href="/calendar"
                  icon={CalendarDaysIcon}
                  title="Kalendar saya"
                />
                <NavLink
                  href="/spending"
                  icon={ReceiptTextIcon}
                  title="Belanja saya"
                />
                <NavLink
                  href="/vehicles"
                  icon={CarIcon}
                  title="Kenderaan saya"
                />
              </SidebarMenu>
            </SidebarGroup>
            <NavSection
              title="Perniagaan"
              addLabel="Tambah perniagaan"
              icon={StoreIcon}
              isEmpty={!businesses.length}
              onAdd={canAddBusiness ? () => setIsAdding(true) : undefined}
            >
              <BusinessNav businesses={businesses} group={group} />
            </NavSection>
            <NavSection
              title="Circle keluarga"
              addLabel="Cipta circle"
              icon={UsersRoundIcon}
              isEmpty={!circles.length}
              onAdd={canCreateCircle ? () => setIsCreating(true) : undefined}
            >
              <CircleNav circles={circles} group={group} />
            </NavSection>
            {user.isSuperAdmin ? (
              <SidebarGroup>
                <SidebarGroupLabel>Sistem</SidebarGroupLabel>
                <SystemNav />
              </SidebarGroup>
            ) : null}
          </nav>
        </SidebarContent>

        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <DropdownMenuTrigger>
                {/* No tooltip: it would nest a second trigger around the button. */}
                <SidebarMenuButton
                  size="lg"
                  aria-label={`Menu akaun ${user.displayName}`}
                >
                  <UserAvatar
                    name={user.displayName}
                    avatarId={user.avatarId}
                  />
                  {isCollapsed ? null : (
                    <>
                      <span className="grid min-w-0 flex-1 leading-tight">
                        <span className="truncate font-medium">
                          {user.displayName}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          {user.email}
                        </span>
                      </span>
                      <ChevronsUpDownIcon />
                    </>
                  )}
                </SidebarMenuButton>
                <AccountMenu
                  user={user}
                  placement={isMobile ? "top start" : "right bottom"}
                />
              </DropdownMenuTrigger>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
        {handle}
      </Sidebar>
      {/* Outside: on a phone the sidebar closes, with everything in it. */}
      <AddBusinessDialog isOpen={isAdding} onClose={() => setIsAdding(false)} />
      <CreateCircleDialog
        isOpen={isCreating}
        onClose={() => setIsCreating(false)}
      />
    </>
  )
}

"use client"

import type { ReactNode } from "react"
import {
  CalendarDaysIcon,
  CarIcon,
  CircleUserRoundIcon,
  ChevronsUpDownIcon,
  HouseIcon,
  ListTreeIcon,
  MapPinIcon,
} from "lucide-react"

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

import type { ShellCircle, ShellUser } from "../types/shell"
import { AccountMenu, UserAvatar } from "./account-menu"
import { CircleNav } from "./circle-nav"
import { NavLink } from "./nav-link"
import { SidebarLogo } from "./sidebar-logo"

type AppSidebarProps = {
  user: ShellUser
  circles: ShellCircle[]
  handle: ReactNode
}

export function AppSidebar({ user, circles, handle }: AppSidebarProps) {
  const { isMobile, state } = useSidebar()
  const isCollapsed = state === "collapsed" && !isMobile

  return (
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
                href="/profile"
                icon={CircleUserRoundIcon}
                title="Profil saya"
              />
              <NavLink href="/vehicles" icon={CarIcon} title="Kenderaan saya" />
            </SidebarMenu>
          </SidebarGroup>
          {circles.length ? (
            <SidebarGroup>
              <SidebarGroupLabel>Circle keluarga</SidebarGroupLabel>
              <CircleNav circles={circles} />
            </SidebarGroup>
          ) : null}
          {user.isSuperAdmin ? (
            <SidebarGroup>
              <SidebarGroupLabel>Data sistem</SidebarGroupLabel>
              <SidebarMenu>
                <NavLink
                  href="/system/vehicles"
                  icon={ListTreeIcon}
                  title="Katalog kenderaan"
                />
                <NavLink
                  href="/system/postcodes"
                  icon={MapPinIcon}
                  title="Poskod"
                />
              </SidebarMenu>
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
                <UserAvatar user={user} />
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
  )
}

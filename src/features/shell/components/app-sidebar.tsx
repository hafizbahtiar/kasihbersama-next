"use client"

import type { ReactNode } from "react"
import { usePathname } from "next/navigation"
import {
  HouseIcon,
  ChevronsUpDownIcon,
  UsersRoundIcon,
  type LucideIcon,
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
            </SidebarMenu>
          </SidebarGroup>
          {circles.length ? (
            <SidebarGroup>
              <SidebarGroupLabel>Circle keluarga</SidebarGroupLabel>
              <SidebarMenu>
                {circles.map(({ id, name }) => (
                  <NavLink
                    key={id}
                    href={`/circles/${id}`}
                    icon={UsersRoundIcon}
                    title={name}
                  />
                ))}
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

function NavLink({
  href,
  icon: Icon,
  title,
}: {
  href: string
  icon: LucideIcon
  title: string
}) {
  const isActive = usePathname() === href
  const { setOpenMobile } = useSidebar()

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        href={href}
        isActive={isActive}
        aria-current={isActive ? "page" : undefined}
        tooltip={title}
        onPress={() => setOpenMobile(false)}
        // A short bar on the left marks the current page.
        className="relative before:absolute before:left-0 before:h-0 before:w-0.75 before:rounded-r-full before:bg-primary before:transition-[height] data-active:before:h-5 data-active:[&>svg]:text-primary dark:data-active:[&>svg]:text-foreground"
      >
        <Icon />
        <span>{title}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

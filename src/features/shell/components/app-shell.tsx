"use client"

import { useState, type CSSProperties, type ReactNode } from "react"

import { UserAvatar } from "@/shared/components/avatar/user-avatar"
import { OfflineNotice } from "@/shared/components/feedback/offline-notice"
import { Button } from "@/shared/components/ui/button"
import { DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu"
import { Separator } from "@/shared/components/ui/separator"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/shared/components/ui/sidebar"
import { ResizeHandle } from "@/shared/components/layout/resize-handle"
import { useResizable } from "@/shared/hooks/use-resizable"

import { SIDEBAR_WIDTH, SIDEBAR_WIDTH_COOKIE } from "../lib/sidebar-width"
import type { ShellBusiness, ShellCircle, ShellUser } from "../types/shell"
import { AccountMenu } from "./account-menu"
import { AppBreadcrumb } from "./app-breadcrumb"
import { AppSidebar } from "./app-sidebar"

type AppShellProps = {
  user: ShellUser
  circles: ShellCircle[]
  /** False once their plan has no room for another. */
  canCreateCircle: boolean
  /** The reader's own. */
  businesses: ShellBusiness[]
  /** As with `canCreateCircle`. */
  canAddBusiness: boolean
  defaultOpen: boolean
  defaultWidth: number
  /** Beside the account menu. */
  headerEnd: ReactNode
  children: ReactNode
}

/** The frame around every signed-in page: sidebar, header and content card. */
export function AppShell({
  user,
  circles,
  canCreateCircle,
  businesses,
  canAddBusiness,
  defaultOpen,
  defaultWidth,
  headerEnd,
  children,
}: AppShellProps) {
  const [width, setWidth] = useState(defaultWidth)
  const { isResizing, handleProps } = useResizable({
    value: width,
    min: SIDEBAR_WIDTH.min,
    max: SIDEBAR_WIDTH.max,
    defaultValue: SIDEBAR_WIDTH.default,
    onChange: setWidth,
    onCommit: (size) => {
      document.cookie = `${SIDEBAR_WIDTH_COOKIE}=${size}; path=/; max-age=31536000; samesite=lax`
    },
  })

  return (
    <SidebarProvider
      defaultOpen={defaultOpen}
      style={{ "--sidebar-width": `${width}px` } as CSSProperties}
      // While dragging, an animated width would lag behind the pointer.
      data-resizing={isResizing || undefined}
      className="h-svh overflow-hidden data-resizing:cursor-col-resize data-resizing:select-none data-resizing:**:transition-none"
    >
      <AppSidebar
        user={user}
        circles={circles}
        canCreateCircle={canCreateCircle}
        businesses={businesses}
        canAddBusiness={canAddBusiness}
        handle={<SidebarHandle {...handleProps} />}
      />
      <SidebarInset className="min-w-0 overflow-hidden">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mx-1 my-4.5" />
          <AppBreadcrumb circles={circles} businesses={businesses} />
          <div className="ml-auto flex items-center gap-2">
            {headerEnd}
            <DropdownMenuTrigger>
              <Button
                variant="ghost"
                size="icon"
                className="rounded-full"
                aria-label={`Menu akaun ${user.displayName}`}
              >
                <UserAvatar name={user.displayName} avatarId={user.avatarId} />
              </Button>
              <AccountMenu user={user} placement="bottom end" />
            </DropdownMenuTrigger>
          </div>
        </header>
        <OfflineNotice />
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain p-4 md:p-6">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

/** Not on phones, or when the sidebar is only icons. */
function SidebarHandle(props: ReturnType<typeof useResizable>["handleProps"]) {
  const { isMobile, state } = useSidebar()
  return isMobile || state === "collapsed" ? null : (
    <ResizeHandle
      {...props}
      label="Ubah lebar menu sisi"
      className="-right-2"
    />
  )
}

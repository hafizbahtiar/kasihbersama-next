"use client"

import { useState, type CSSProperties, type ReactNode } from "react"

import { Button } from "@/shared/components/ui/button"
import { DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu"
import { Separator } from "@/shared/components/ui/separator"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/shared/components/ui/sidebar"
import { useResizable } from "@/shared/hooks/use-resizable"

import { SIDEBAR_WIDTH, SIDEBAR_WIDTH_COOKIE } from "../lib/sidebar-width"
import type { ShellCircle, ShellUser } from "../types/shell"
import { AccountMenu, UserAvatar } from "./account-menu"
import { AppBreadcrumb } from "./app-breadcrumb"
import { AppSidebar } from "./app-sidebar"

type AppShellProps = {
  user: ShellUser
  circles: ShellCircle[]
  defaultOpen: boolean
  defaultWidth: number
  children: ReactNode
}

/** The frame around every signed-in page: sidebar, header and content card. */
export function AppShell({
  user,
  circles,
  defaultOpen,
  defaultWidth,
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
        handle={<ResizeHandle {...handleProps} />}
      />
      <SidebarInset className="min-w-0 overflow-hidden">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mx-1 my-4.5" />
          <AppBreadcrumb circles={circles} />
          <div className="ml-auto">
            <DropdownMenuTrigger>
              <Button
                variant="ghost"
                size="icon"
                className="rounded-full"
                aria-label={`Menu akaun ${user.displayName}`}
              >
                <UserAvatar user={user} />
              </Button>
              <AccountMenu user={user} placement="bottom end" />
            </DropdownMenuTrigger>
          </div>
        </header>
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain p-4 md:p-6">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

/** On the sidebar's right edge. Not on phones, or when it is only icons. */
function ResizeHandle(props: ReturnType<typeof useResizable>["handleProps"]) {
  const { isMobile, state } = useSidebar()
  if (isMobile || state === "collapsed") {
    return null
  }
  return (
    <div
      {...props}
      aria-label="Ubah lebar menu sisi"
      title="Seret untuk ubah lebar, klik dua kali untuk lebar asal"
      className="absolute inset-y-0 -right-2 z-20 w-4 cursor-col-resize touch-none outline-none after:absolute after:inset-y-0 after:left-1/2 after:w-0.5 after:-translate-x-1/2 after:transition-colors hover:after:bg-sidebar-border focus-visible:after:bg-ring in-data-resizing:after:bg-primary"
    />
  )
}

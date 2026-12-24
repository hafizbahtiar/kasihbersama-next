"use client"

import { useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import {
  ChevronRightIcon,
  GripVerticalIcon,
  UsersRoundIcon,
} from "lucide-react"
import { toast } from "sonner"

import { reorderCirclesAction } from "@/features/circles/actions/circle-actions"
import {
  circlePath,
  OVERVIEW_TITLE,
  sectionsFor,
} from "@/features/circles/lib/sections"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/shared/components/ui/sidebar"
import { useReorder } from "@/shared/hooks/use-reorder"
import { unwrap } from "@/shared/lib/action-result"
import { messageForError } from "@/shared/lib/app-error"
import { cn } from "@/shared/lib/utils"

import type { ShellCircle } from "../types/shell"
import { MARKED } from "./nav-link"

/** Every circle, in the order this person dragged them into. */
export function CircleNav({ circles }: { circles: ShellCircle[] }) {
  const router = useRouter()
  // Ahead of the server, until the page comes back with the same order.
  const [order, setOrder] = useState<string[]>()
  const place = (id: string) => {
    const index = order?.indexOf(id) ?? -1
    // A circle joined since goes last.
    return index < 0 ? circles.length : index
  }
  const sorted = order
    ? circles.toSorted((a, b) => place(a.id) - place(b.id))
    : circles

  const { draggingId, itemRef, handleProps } = useReorder({
    ids: sorted.map(({ id }) => id),
    onChange: setOrder,
    onCommit: async (ids) => {
      try {
        await unwrap(reorderCirclesAction(ids))
      } catch (cause) {
        setOrder(undefined)
        toast.error(messageForError(cause))
      }
      // Other pages list the circles in this order too.
      router.refresh()
    },
  })

  return (
    <SidebarMenu className={cn(draggingId && "select-none")}>
      {sorted.map((circle) => (
        <div
          key={circle.id}
          ref={itemRef(circle.id)}
          data-dragging={circle.id === draggingId || undefined}
          className="rounded-md data-dragging:relative data-dragging:z-10 data-dragging:bg-sidebar data-dragging:shadow-md data-dragging:ring-1 data-dragging:ring-sidebar-border"
        >
          <CircleLinks
            circle={circle}
            isOnly={circles.length === 1}
            handleProps={
              circles.length > 1
                ? (onTap) => handleProps(circle.id, onTap)
                : undefined
            }
          />
        </div>
      ))}
    </SidebarMenu>
  )
}

/**
 * The name only shows or hides the circle's pages. They show by themselves in
 * the circle that is open, until someone says otherwise.
 */
function CircleLinks({
  circle: { id, name, role },
  isOnly,
  handleProps,
}: {
  circle: ShellCircle
  isOnly: boolean
  handleProps?: (
    onTap: () => void
  ) => ReturnType<ReturnType<typeof useReorder>["handleProps"]>
}) {
  const path = circlePath(id)
  const pathname = usePathname()
  const isInside = pathname === path || pathname.startsWith(`${path}/`)
  const [choice, setChoice] = useState<boolean>()
  const isOpen = choice ?? (isInside || isOnly)
  const { state, isMobile, setOpen } = useSidebar()
  const isIcons = state === "collapsed" && !isMobile

  function toggle() {
    // The pages are text, so icons alone have no room for them.
    setOpen(true)
    setChoice(isIcons || !isOpen)
  }

  return (
    <>
      <SidebarMenuItem>
        <SidebarMenuButton
          // Marks the way back when the current page itself is hidden.
          isActive={isInside && (!isOpen || isIcons)}
          aria-expanded={isOpen && !isIcons}
          tooltip={name}
          onPress={toggle}
          className={MARKED}
        >
          <UsersRoundIcon
            className={cn(
              handleProps &&
                !isIcons &&
                "transition-opacity group-hover/menu-item:opacity-0 group-has-[[data-drag-handle]:focus-visible]/menu-item:opacity-0 pointer-coarse:opacity-0"
            )}
          />
          <span title={name} className="flex-1 truncate">
            {name}
          </span>
          <ChevronRightIcon
            className={cn(
              "transition-transform group-data-[collapsible=icon]:hidden motion-reduce:transition-none",
              isOpen && "rotate-90"
            )}
          />
        </SidebarMenuButton>
        {handleProps && !isIcons ? (
          // Takes the icon's place, so it needs no room of its own.
          <div
            {...handleProps(toggle)}
            data-drag-handle
            aria-label={`Susun ${name}: seret, atau tekan anak panah atas dan bawah`}
            title="Seret untuk susun"
            className="absolute top-0 left-0 grid size-8 cursor-grab touch-none place-items-center rounded-md text-muted-foreground opacity-0 ring-sidebar-ring transition-opacity outline-none group-hover/menu-item:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 active:cursor-grabbing pointer-coarse:opacity-100"
          >
            <GripVerticalIcon className="size-4" />
          </div>
        ) : null}
      </SidebarMenuItem>
      <div
        role="group"
        aria-label={name}
        inert={!isOpen}
        className={cn(
          "grid transition-[grid-template-rows] duration-200 group-data-[collapsible=icon]:hidden motion-reduce:transition-none",
          isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        )}
      >
        <div className="min-w-0 overflow-hidden">
          <CircleTree
            pathname={pathname}
            pages={[
              { href: path, title: OVERVIEW_TITLE },
              ...sectionsFor(role).map(({ slug, title }) => ({
                href: circlePath(id, slug),
                title,
              })),
            ]}
          />
        </div>
      </div>
    </>
  )
}

/** Branches from under the circle's icon, coloured down to the current page. */
function CircleTree({
  pathname,
  pages,
}: {
  pathname: string
  pages: { href: string; title: string }[]
}) {
  const { setOpenMobile } = useSidebar()
  const current = pages.findIndex(({ href }) => href === pathname)

  return (
    <div className="ml-4 pb-1">
      {pages.map(({ href, title }, index) => (
        <SidebarMenuItem
          key={href}
          className={cn(
            "pl-4 before:absolute before:top-0 before:left-0 before:h-1/2 before:w-3 before:rounded-bl-lg before:border-b before:border-l before:border-sidebar-border before:transition-colors",
            "after:absolute after:inset-y-0 after:left-0 after:w-px after:bg-sidebar-border after:transition-colors last:after:hidden",
            index < current && "after:bg-primary dark:after:bg-foreground/60",
            index === current &&
              "before:border-primary after:top-1/2 dark:before:border-foreground/60"
          )}
        >
          <SidebarMenuButton
            href={href}
            isActive={index === current}
            aria-current={index === current ? "page" : undefined}
            onPress={() => setOpenMobile(false)}
            // Inset: the closing animation would cut off an outer ring.
            className="text-muted-foreground focus-visible:ring-inset data-active:text-sidebar-accent-foreground"
          >
            <span>{title}</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </div>
  )
}

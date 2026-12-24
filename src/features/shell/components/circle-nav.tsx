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
  pageOf,
  pagesFor,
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

  const pathname = usePathname()
  const insideId = circles.find(({ id }) =>
    `${pathname}/`.startsWith(`${circlePath(id)}/`)
  )?.id
  // One at a time, so the list stays short. What someone opened or closed holds
  // until they go into another circle, which then opens by itself.
  const [choice, setChoice] = useState<{ insideId?: string; openId?: string }>()
  const openId =
    choice && choice.insideId === insideId
      ? choice.openId
      : (insideId ?? (circles.length === 1 ? circles[0].id : undefined))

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
            pathname={pathname}
            isInside={circle.id === insideId}
            isOpen={circle.id === openId}
            onOpenChange={(isOpen) =>
              setChoice({ insideId, openId: isOpen ? circle.id : undefined })
            }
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

/** The name only shows or hides the circle's pages. */
function CircleLinks({
  circle: { id, name, role },
  pathname,
  isInside,
  isOpen,
  onOpenChange,
  handleProps,
}: {
  circle: ShellCircle
  pathname: string
  isInside: boolean
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  handleProps?: (
    onTap: () => void
  ) => ReturnType<ReturnType<typeof useReorder>["handleProps"]>
}) {
  const path = circlePath(id)
  const section = sectionsFor(role).find(
    ({ slug }) => circlePath(id, slug) === pathname
  )
  const currentHref = section
    ? circlePath(id, pageOf(section.slug).slug)
    : pathname
  const { state, isMobile, setOpen } = useSidebar()
  const isIcons = state === "collapsed" && !isMobile

  function toggle() {
    // The pages are text, so icons alone have no room for them.
    setOpen(true)
    onOpenChange(isIcons || !isOpen)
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
            currentHref={currentHref}
            pages={[
              { href: path, title: OVERVIEW_TITLE },
              ...pagesFor(role).map(({ slug, title }) => ({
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
  currentHref,
  pages,
}: {
  /** The page itself, or the one that the open tab is on. */
  currentHref: string
  pages: { href: string; title: string }[]
}) {
  const { setOpenMobile } = useSidebar()
  const current = pages.findIndex(({ href }) => href === currentHref)

  return (
    <div className="ml-4 pb-1">
      {pages.map(({ href, title }, index) => (
        <SidebarMenuItem key={href} className="group/branch pl-4">
          <Branch
            isPassed={index < current}
            isCurrent={index === current}
            isLast={index === pages.length - 1}
          />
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

/**
 * Dashed while a later page, or this one, is pointed at or focused. Only with a
 * mouse: a phone focuses a link by itself when the sidebar opens.
 */
const LATER_HINT =
  "pointer-fine:group-has-[~*_:focus-visible]/branch:stroke-brand pointer-fine:group-has-[~*_:focus-visible]/branch:[stroke-dasharray:5_3] pointer-fine:group-has-[~*:hover]/branch:stroke-brand pointer-fine:group-has-[~*:hover]/branch:[stroke-dasharray:5_3]"
const OWN_HINT =
  "pointer-fine:group-has-focus-visible/branch:stroke-brand pointer-fine:group-has-focus-visible/branch:[stroke-dasharray:5_3] pointer-fine:group-hover/branch:stroke-brand pointer-fine:group-hover/branch:[stroke-dasharray:5_3]"

/**
 * One page's piece of the tree: solid down to the current page. The three parts
 * do not overlap, or a grey one would break the coloured line it lies on.
 */
function Branch({
  isPassed,
  isCurrent,
  isLast,
}: {
  isPassed: boolean
  isCurrent: boolean
  isLast: boolean
}) {
  const bend = (
    <path
      key="bend"
      d="M.5 10A6 6 0 0 0 6.5 16H12"
      strokeDashoffset={2}
      className={isCurrent ? "stroke-brand" : OWN_HINT}
    />
  )
  const below = isLast ? null : (
    <path
      key="below"
      d="M.5 10V32"
      strokeDashoffset={2}
      className={isPassed ? "stroke-brand" : LATER_HINT}
    />
  )

  return (
    <svg
      aria-hidden
      viewBox="0 0 12 32"
      className="pointer-events-none absolute top-0 left-0 h-8 w-3 fill-none stroke-sidebar-branch transition-[stroke]"
    >
      <path
        d="M.5 0V10"
        className={
          isPassed || isCurrent ? "stroke-brand" : cn(LATER_HINT, OWN_HINT)
        }
      />
      {/* They touch where the bend starts: the coloured one goes on top. */}
      {isPassed ? [bend, below] : [below, bend]}
    </svg>
  )
}

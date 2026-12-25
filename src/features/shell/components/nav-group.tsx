"use client"

import type { ReactNode } from "react"
import { ChevronRightIcon, type LucideIcon } from "lucide-react"

import {
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/shared/components/ui/sidebar"
import { cn } from "@/shared/lib/utils"

import { MARKED } from "./nav-link"

/** A name that only shows or hides the pages under it. */
export function NavGroup({
  icon: Icon,
  title,
  pages,
  currentHref,
  isInside,
  isOpen,
  onOpenChange,
  handle,
}: {
  icon: LucideIcon
  title: string
  pages: { href: string; title: string }[]
  /** The page itself, or the one that the open tab is on. */
  currentHref?: string
  isInside: boolean
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  /** Takes the icon's place when pointed at. A tap on it should `toggle`. */
  handle?: (toggle: () => void) => ReactNode
}) {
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
          tooltip={title}
          onPress={toggle}
          className={MARKED}
        >
          <Icon
            className={cn(
              handle &&
                !isIcons &&
                "transition-opacity group-hover/menu-item:opacity-0 group-has-[[data-drag-handle]:focus-visible]/menu-item:opacity-0 pointer-coarse:opacity-0"
            )}
          />
          <span title={title} className="flex-1 truncate">
            {title}
          </span>
          <ChevronRightIcon
            className={cn(
              "transition-transform group-data-[collapsible=icon]:hidden motion-reduce:transition-none",
              isOpen && "rotate-90"
            )}
          />
        </SidebarMenuButton>
        {isIcons ? null : handle?.(toggle)}
      </SidebarMenuItem>
      <div
        role="group"
        aria-label={title}
        inert={!isOpen}
        className={cn(
          "grid transition-[grid-template-rows] duration-200 group-data-[collapsible=icon]:hidden motion-reduce:transition-none",
          isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        )}
      >
        <div className="min-w-0 overflow-hidden">
          <NavTree currentHref={currentHref} pages={pages} />
        </div>
      </div>
    </>
  )
}

/** Branches from under the group's icon, coloured down to the current page. */
function NavTree({
  currentHref,
  pages,
}: {
  currentHref?: string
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

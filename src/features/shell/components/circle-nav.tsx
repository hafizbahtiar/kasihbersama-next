"use client"

import { useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { GripVerticalIcon, UsersRoundIcon } from "lucide-react"
import { toast } from "sonner"

import { reorderCirclesAction } from "@/features/circles/actions/circle-actions"
import {
  circlePath,
  OVERVIEW_TITLE,
  pageOf,
  pagesFor,
  sectionsFor,
} from "@/features/circles/lib/sections"
import { SidebarMenu } from "@/shared/components/ui/sidebar"
import { useReorder } from "@/shared/hooks/use-reorder"
import { unwrap } from "@/shared/lib/action-result"
import { messageForError } from "@/shared/lib/app-error"
import { cn } from "@/shared/lib/utils"

import type { ShellCircle } from "../types/shell"
import { NavGroup } from "./nav-group"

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

  return (
    <NavGroup
      icon={UsersRoundIcon}
      title={name}
      currentHref={currentHref}
      pages={[
        { href: path, title: OVERVIEW_TITLE },
        ...pagesFor(role).map(({ slug, title }) => ({
          href: circlePath(id, slug),
          title,
        })),
      ]}
      isInside={isInside}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      handle={
        handleProps &&
        ((toggle) => (
          <div
            {...handleProps(toggle)}
            data-drag-handle
            aria-label={`Susun ${name}: seret, atau tekan anak panah atas dan bawah`}
            title="Seret untuk susun"
            className="absolute top-0 left-0 grid size-8 cursor-grab touch-none place-items-center rounded-md text-muted-foreground opacity-0 ring-sidebar-ring transition-opacity outline-none group-hover/menu-item:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 active:cursor-grabbing pointer-coarse:opacity-100"
          >
            <GripVerticalIcon className="size-4" />
          </div>
        ))
      }
    />
  )
}

"use client"

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { flushSync } from "react-dom"

type ReorderOptions = {
  /** Current order. The caller owns the state. */
  ids: string[]
  /** Every step of a drag or key press. */
  onChange: (ids: string[]) => void
  /** Once, when the drag or key press ends with a new order. */
  onCommit: (ids: string[]) => void
}

function moved(ids: string[], from: number, to: number) {
  const next = ids.filter((_, index) => index !== from)
  next.splice(to, 0, ids[from])
  return next
}

/** Less than this is a press, not a drag. */
const DRAG_THRESHOLD_PX = 4

/**
 * For a vertical list whose items may differ in height. Give each item
 * `itemRef(id)` and spread `handleProps(id)` on its handle, which also takes
 * the up and down arrow keys. The dragged item follows the pointer, and the
 * others glide out of its way.
 */
export function useReorder({ ids, onChange, onCommit }: ReorderOptions) {
  const [draggingId, setDraggingId] = useState<string>()
  const items = useRef(new Map<string, HTMLElement>())
  const glides = useRef(new Map<string, Animation>())

  /** Makes a change, then lets the items glide from where they were seen. */
  function glide(change: () => void, exceptId?: string) {
    const seen = new Map(
      [...items.current].map(([id, element]) => [
        id,
        element.getBoundingClientRect().top,
      ])
    )
    flushSync(change)
    const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches
    for (const [id, element] of items.current) {
      if (id === exceptId) {
        continue
      }
      glides.current.get(id)?.cancel()
      const from = (seen.get(id) ?? 0) - element.getBoundingClientRect().top
      const animation = element.animate(
        { transform: [`translateY(${from}px)`, "none"] },
        {
          duration: isStill || Math.abs(from) < 1 ? 0 : 220,
          easing: "cubic-bezier(0.2, 0, 0, 1)",
        }
      )
      // A dropped item stays on top until it has landed.
      animation.onfinish = () =>
        setDraggingId((current) => (current === id ? undefined : current))
      glides.current.set(id, animation)
    }
  }

  function startDrag(id: string, startY: number, onTap?: () => void) {
    const dragged = items.current.get(id)
    const list = dragged?.parentElement
    if (!dragged || !list) {
      return
    }
    // Places in the list, which unlike rects do not count the movement.
    const topOf = (element: HTMLElement) =>
      element.offsetTop - (list.firstElementChild as HTMLElement).offsetTop
    const grabbedAt = startY - list.getBoundingClientRect().top - topOf(dragged)
    let order = ids
    let isDragging = false

    function onMove({ clientY }: globalThis.PointerEvent) {
      if (!dragged || !list) {
        return
      }
      if (!isDragging) {
        if (Math.abs(clientY - startY) < DRAG_THRESHOLD_PX) {
          return
        }
        isDragging = true
        glides.current.get(id)?.cancel()
        setDraggingId(id)
      }
      const { top, height } = list.getBoundingClientRect()
      const wanted = Math.min(
        Math.max(clientY - top - grabbedAt, 0),
        height - dragged.offsetHeight
      )
      while (true) {
        const index = order.indexOf(id)
        const previous = items.current.get(order[index - 1])
        const next = items.current.get(order[index + 1])
        // Past the middle of a neighbour, whatever its height.
        const to =
          previous && wanted < topOf(previous) + previous.offsetHeight / 2
            ? index - 1
            : next &&
                wanted + dragged.offsetHeight >
                  topOf(next) + next.offsetHeight / 2
              ? index + 1
              : index
        if (to === index) {
          break
        }
        order = moved(order, index, to)
        glide(() => onChange(order), id)
      }
      dragged.style.transform = `translateY(${wanted - topOf(dragged)}px)`
    }

    function end(event: globalThis.PointerEvent) {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", end)
      window.removeEventListener("pointercancel", end)
      const isCancelled = event.type === "pointercancel"
      if (!isDragging) {
        if (!isCancelled) {
          onTap?.()
        }
        return
      }
      glide(() => {
        if (dragged) {
          dragged.style.transform = ""
        }
        if (isCancelled) {
          onChange(ids)
        }
      })
      if (!isCancelled && order.some((other, index) => other !== ids[index])) {
        onCommit(order)
      }
    }

    // On the window: moving the item in the page would end a pointer capture.
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", end)
    window.addEventListener("pointercancel", end)
  }

  return {
    draggingId,
    itemRef: (id: string) => (element: HTMLElement | null) => {
      if (element) {
        items.current.set(id, element)
      } else {
        items.current.delete(id)
      }
    },
    /** `onTap` runs when the handle is pressed without dragging. */
    handleProps: (id: string, onTap?: () => void) => ({
      role: "button",
      tabIndex: 0,
      onPointerDown(event: PointerEvent<HTMLElement>) {
        if (event.button === 0 && event.isPrimary) {
          startDrag(id, event.clientY, onTap)
        }
      },
      onKeyDown(event: KeyboardEvent<HTMLElement>) {
        const step = { ArrowUp: -1, ArrowDown: 1 }[event.key]
        if (!step) {
          return
        }
        event.preventDefault()
        const from = ids.indexOf(id)
        const to = from + step
        if (to >= 0 && to < ids.length) {
          const next = moved(ids, from, to)
          glide(() => onChange(next))
          onCommit(next)
        }
      },
    }),
  }
}

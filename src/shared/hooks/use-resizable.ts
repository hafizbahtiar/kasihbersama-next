"use client"

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react"

type ResizableOptions = {
  /** Current width in px. The caller owns the state. */
  value: number
  min: number
  max: number
  /** Double-clicking the handle goes back to this. */
  defaultValue: number
  /** Every step of a drag or key press, already within the limits. */
  onChange: (size: number) => void
  /** Once, when the drag or key press ends. */
  onCommit: (size: number) => void
}

const KEY_STEP = 16

/**
 * For a panel whose right edge can be dragged. Spread `handleProps` on the
 * handle: it also takes the arrow keys, Home and End.
 */
export function useResizable({
  value,
  min,
  max,
  defaultValue,
  onChange,
  onCommit,
}: ResizableOptions) {
  const [isResizing, setIsResizing] = useState(false)
  const drag = useRef<{ x: number; from: number; last: number }>(undefined)

  function resize(size: number) {
    const next = Math.min(max, Math.max(min, Math.round(size)))
    onChange(next)
    return next
  }

  function endDrag() {
    if (drag.current) {
      onCommit(drag.current.last)
      drag.current = undefined
      setIsResizing(false)
    }
  }

  const handleProps = {
    role: "separator",
    tabIndex: 0,
    "aria-orientation": "vertical" as const,
    "aria-valuemin": min,
    "aria-valuemax": max,
    "aria-valuenow": value,
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.button !== 0) {
        return
      }
      event.preventDefault()
      // Keeps the drag going while the pointer is off the thin handle.
      event.currentTarget.setPointerCapture(event.pointerId)
      drag.current = { x: event.clientX, from: value, last: value }
      setIsResizing(true)
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      if (drag.current) {
        const { x, from } = drag.current
        drag.current.last = resize(from + event.clientX - x)
      }
    },
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
    onDoubleClick: () => onCommit(resize(defaultValue)),
    onKeyDown(event: KeyboardEvent<HTMLElement>) {
      const sizes: Record<string, number> = {
        ArrowLeft: value - KEY_STEP,
        ArrowRight: value + KEY_STEP,
        Home: min,
        End: max,
      }
      if (event.key in sizes) {
        event.preventDefault()
        onCommit(resize(sizes[event.key]))
      }
    },
  }

  return { isResizing, handleProps }
}

"use client"

import { useState } from "react"
import { usePathname } from "next/navigation"

/**
 * One circle or business at a time, so the sidebar stays short. What someone
 * opened or closed holds until they go into another one, which then opens by
 * itself.
 */
export function useOpenGroup(fallbackId?: string) {
  const insideId = /^\/(?:circles|businesses)\/([^/]+)/.exec(usePathname())?.[1]
  const [choice, setChoice] = useState<{ insideId?: string; openId?: string }>()
  return {
    /** The one the current page is of. */
    insideId,
    openId:
      choice && choice.insideId === insideId
        ? choice.openId
        : (insideId ?? fallbackId),
    setOpen: (id: string, isOpen: boolean) =>
      setChoice({ insideId, openId: isOpen ? id : undefined }),
  }
}
export type OpenGroup = ReturnType<typeof useOpenGroup>

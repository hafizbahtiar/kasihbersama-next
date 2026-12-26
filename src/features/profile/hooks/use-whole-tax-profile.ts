"use client"

import { useState } from "react"
import { toast } from "sonner"

import { unwrap } from "@/shared/lib/action-result"
import { messageForError } from "@/shared/lib/app-error"

import { getTaxProfileAction } from "../actions/tax-profile-actions"
import type { TaxProfile } from "../types/tax-profile"

/** Its numbers are fetched only when someone edits it. */
export function useWholeTaxProfile(onOpen: (profile: TaxProfile) => void) {
  const [isOpening, setIsOpening] = useState(false)
  async function open(id: string) {
    setIsOpening(true)
    try {
      onOpen(await unwrap(getTaxProfileAction(id)))
    } catch (cause) {
      toast.error(messageForError(cause))
    }
    setIsOpening(false)
  }
  return { open, isOpening }
}

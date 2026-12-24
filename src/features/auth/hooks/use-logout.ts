"use client"

import { toast } from "sonner"

import { useFormGuards } from "@/shared/components/providers/form-guard-provider"
import { useSubmit } from "@/shared/hooks/use-submit"
import { unwrap } from "@/shared/lib/action-result"
import { messageForError } from "@/shared/lib/app-error"

import { logoutAction } from "../actions/auth-actions"
import { openAsNewSession } from "../lib/redirect"

export function useLogout() {
  const { submit, isSubmitting } = useSubmit()

  const { leavePage } = useFormGuards()

  const endSession = () =>
    submit(async () => {
      try {
        await unwrap(logoutAction())
        openAsNewSession("/login")
      } catch (cause) {
        toast.error(messageForError(cause))
      }
    })

  const logout = () => leavePage(() => void endSession())

  return { logout, isLoggingOut: isSubmitting }
}

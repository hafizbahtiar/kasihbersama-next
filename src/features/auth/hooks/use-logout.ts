"use client"

import { toast } from "sonner"

import { useSubmit } from "@/shared/hooks/use-submit"
import { unwrap } from "@/shared/lib/action-result"
import { messageForError } from "@/shared/lib/app-error"

import { logoutAction } from "../actions/auth-actions"
import { openAsNewSession } from "../lib/redirect"

export function useLogout() {
  const { submit, isSubmitting } = useSubmit()

  const logout = () =>
    submit(async () => {
      try {
        await unwrap(logoutAction())
        openAsNewSession("/login")
      } catch (cause) {
        toast.error(messageForError(cause))
      }
    })

  return { logout, isLoggingOut: isSubmitting }
}

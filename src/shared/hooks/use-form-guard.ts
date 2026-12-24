"use client"

import { useCallback, useState } from "react"

import { useFormGuards } from "@/shared/components/providers/form-guard-provider"
import { FormGuard } from "@/shared/lib/form-guard"

/**
 * Asks before what was typed into a form is lost. Put `formRef` on the form,
 * and call `markSaved` after saving if the form stays open.
 */
export function useFormGuard() {
  const { add, leaveForm } = useFormGuards()
  const [guard] = useState(() => new FormGuard())

  const formRef = useCallback(
    (form: HTMLFormElement | null) => {
      if (!form) {
        return
      }
      guard.attach(form)
      const remove = add(guard)
      return () => {
        remove()
        guard.attach(null)
      }
    },
    [add, guard]
  )

  return {
    formRef,
    markSaved: () => guard.markSaved(),
    /** For closing only this form, such as its dialog. */
    leave: (proceed: () => void) => leaveForm(guard, proceed),
  }
}

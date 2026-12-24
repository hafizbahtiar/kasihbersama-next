"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { messageForError } from "@/shared/lib/app-error"

/** For a button without a form: does it, says how it went, shows the new state. */
export function useQuickAction() {
  const router = useRouter()
  const [isBusy, setIsBusy] = useState(false)

  async function run<T>(
    work: () => Promise<T>,
    done: string | ((result: T) => string),
    goTo?: string
  ) {
    setIsBusy(true)
    try {
      const result = await work()
      toast.success(typeof done === "string" ? done : done(result))
      if (goTo) {
        router.replace(goTo)
      }
    } catch (cause) {
      toast.error(messageForError(cause))
    }
    setIsBusy(false)
    // After a failure too: someone else may have changed it first. And after
    // moving on, because the sidebar lists the circles.
    router.refresh()
  }

  return { run, isBusy }
}

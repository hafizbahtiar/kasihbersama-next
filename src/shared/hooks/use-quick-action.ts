"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { messageForError } from "@/shared/lib/app-error"

/** For a button without a form: does it, says how it went, shows the new state. */
export function useQuickAction() {
  const router = useRouter()
  const [isBusy, setIsBusy] = useState(false)

  async function run(
    work: () => Promise<unknown>,
    done: string,
    goTo?: string
  ) {
    setIsBusy(true)
    try {
      await work()
      toast.success(done)
      if (goTo) {
        router.replace(goTo)
      }
    } catch (cause) {
      toast.error(messageForError(cause))
    } finally {
      setIsBusy(false)
    }
    // After a failure too: someone else may have changed it first. And after
    // moving on, because the sidebar lists the circles.
    router.refresh()
  }

  return { run, isBusy }
}

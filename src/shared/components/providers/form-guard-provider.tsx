"use client"

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react"
import { useRouter } from "next/navigation"

import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import type { FormGuard } from "@/shared/lib/form-guard"

type Navigation = EventTarget & { traverseTo(key: string): unknown }
type NavigateEvent = Event & {
  navigationType: string
  destination: { key: string }
}

/** Runs `proceed` now, or after the person agrees to lose what they typed. */
type Leave = (proceed: () => void) => void

type FormGuards = {
  /** Answers with a function that takes it away again. */
  add: (guard: FormGuard) => () => void
  leaveForm: (guard: FormGuard, proceed: () => void) => void
  leavePage: Leave
}

const FormGuardContext = createContext<FormGuards | null>(null)

export function useFormGuards() {
  const guards = useContext(FormGuardContext)
  if (!guards) {
    throw new Error("useFormGuards needs a FormGuardProvider above it.")
  }
  return guards
}

/**
 * Asks before anything typed into a guarded form is lost: closing its dialog,
 * following a link, going back, reloading or closing the tab.
 */
export function FormGuardProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [active] = useState(() => new Set<FormGuard>())
  const [asking, setAsking] = useState<{
    proceed: () => void
    dirty: FormGuard[]
  }>()

  const [guards] = useState<FormGuards>(() => {
    const leave = (from: FormGuard[], proceed: () => void) => {
      const dirty = from.filter((guard) => guard.isDirty())
      if (dirty.length) {
        setAsking({ proceed, dirty })
      } else {
        proceed()
      }
    }
    return {
      add(guard) {
        active.add(guard)
        return () => void active.delete(guard)
      },
      leaveForm: (guard, proceed) => leave([guard], proceed),
      leavePage: (proceed) => leave([...active], proceed),
    }
  })

  useEffect(() => {
    const isDirty = () => [...active].some((guard) => guard.isDirty())

    // Reloading or closing the tab: the browser shows its own question.
    const onUnload = (event: BeforeUnloadEvent) => {
      if (isDirty()) {
        event.preventDefault()
      }
    }

    // Before React sees it, so it covers every kind of link in the app.
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.("a[href]")
      if (
        !(link instanceof HTMLAnchorElement) ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        (link.target && link.target !== "_self") ||
        link.origin !== window.location.origin ||
        !isDirty()
      ) {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      const path = link.pathname + link.search + link.hash
      guards.leavePage(() => router.push(path))
    }

    // Back and forward, in browsers with the Navigation API.
    const { navigation } = window as { navigation?: Navigation }
    const onNavigate = (raw: Event) => {
      const event = raw as NavigateEvent
      if (
        event.navigationType === "traverse" &&
        event.cancelable &&
        isDirty()
      ) {
        event.preventDefault()
        const { key } = event.destination
        guards.leavePage(() => navigation?.traverseTo(key))
      }
    }

    window.addEventListener("beforeunload", onUnload)
    document.addEventListener("click", onClick, true)
    navigation?.addEventListener("navigate", onNavigate)
    return () => {
      window.removeEventListener("beforeunload", onUnload)
      document.removeEventListener("click", onClick, true)
      navigation?.removeEventListener("navigate", onNavigate)
    }
  }, [active, guards, router])

  return (
    <FormGuardContext value={guards}>
      {children}
      <ConfirmDialog
        isOpen={asking !== undefined}
        onOpenChange={() => setAsking(undefined)}
        title="Buang perubahan?"
        description="Apa yang anda isi belum disimpan, dan akan hilang."
        confirmLabel="Buang"
        cancelLabel="Terus mengisi"
        variant="destructive"
        onConfirm={() => {
          // They agreed to lose these, so nothing asks about them again.
          asking?.dirty.forEach((guard) => active.delete(guard))
          asking?.proceed()
        }}
      />
    </FormGuardContext>
  )
}

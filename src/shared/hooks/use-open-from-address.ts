import { useEffect, useEffectEvent } from "react"
import { useSearchParams } from "next/navigation"

/**
 * Opens the record that `?open=<id>` in the address names. The address forgets
 * it at once, so a reload leaves it closed and the same link works again.
 */
export function useOpenFromAddress(open: (id: string) => void) {
  const id = useSearchParams().get("open")
  const show = useEffectEvent(open)
  useEffect(() => {
    if (id) {
      show(id)
      const url = new URL(window.location.href)
      url.searchParams.delete("open")
      window.history.replaceState(null, "", url)
    }
  }, [id])
}

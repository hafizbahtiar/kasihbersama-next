import { useEffect, useEffectEvent } from "react"
import { useSearchParams } from "next/navigation"

/**
 * Opens the record that `?open=<id>` in the address names. The address then
 * forgets it, so a reload leaves it closed and the same link works again.
 * `open` answers whether it has that record: on a page with tabs, the one being
 * left sees the address first and must keep it for the next.
 */
export function useOpenFromAddress(open: (id: string) => boolean) {
  const id = useSearchParams().get("open")
  const show = useEffectEvent(open)
  useEffect(() => {
    if (id && show(id)) {
      const url = new URL(window.location.href)
      url.searchParams.delete("open")
      window.history.replaceState(null, "", url)
    }
  }, [id])
}

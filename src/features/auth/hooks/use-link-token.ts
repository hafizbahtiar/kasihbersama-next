"use client"

import { useSyncExternalStore } from "react"

/** Opening another link in the same tab only changes the part after "#". */
const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange)
  return () => window.removeEventListener("hashchange", onChange)
}
const readToken = () =>
  new URLSearchParams(window.location.hash.slice(1)).get("token") ?? ""

/** The `#token=` from an emailed link. Undefined until the browser has the page. */
export function useLinkToken() {
  return useSyncExternalStore<string | undefined>(
    subscribe,
    readToken,
    () => undefined
  )
}

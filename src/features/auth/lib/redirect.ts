export const HOME_PATH = "/home"

export function loginPath(next: string) {
  return `/login?next=${encodeURIComponent(next)}`
}

export function secondStepPath(next: string) {
  return `/second-step?next=${encodeURIComponent(next)}`
}

/** Where to go after login. `next` is from the URL, so only same-site paths pass. */
export function pathAfterLogin(search: string) {
  const next = new URLSearchParams(search).get("next")
  const base = "http://same-site.invalid"
  if (!next || !URL.canParse(next, base)) {
    return HOME_PATH
  }
  const url = new URL(next, base)
  // "/.//evil.com" normalises to "//evil.com", which browsers treat as a host.
  if (url.origin !== base || url.pathname.startsWith("//")) {
    return HOME_PATH
  }
  return url.pathname + url.search
}

/**
 * A full page load, not a router navigation: Next keeps visited pages alive in
 * memory, and they would still hold the previous user's data or signed-out state.
 */
export function openAsNewSession(path: string) {
  window.location.replace(path)
}

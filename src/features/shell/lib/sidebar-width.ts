// The layout reads this cookie on the server, so the page arrives at the
// width the person chose. The shell writes it.
export const SIDEBAR_WIDTH_COOKIE = "sidebar_width"
export const SIDEBAR_WIDTH = { min: 208, max: 384, default: 256 }

/** Anyone can edit a cookie, so only a width within the limits counts. */
export function parseSidebarWidth(value: string | undefined) {
  const width = Number(value)
  return width >= SIDEBAR_WIDTH.min && width <= SIDEBAR_WIDTH.max
    ? width
    : SIDEBAR_WIDTH.default
}

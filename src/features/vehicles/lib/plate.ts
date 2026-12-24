/**
 * "wxy1234" and "WXY-1234" both become "WXY 1234", as on a Malaysian plate, so
 * one vehicle is always written one way. Plates of another shape, such as
 * "1M4U 88", keep the spaces as typed.
 */
export function formatPlate(typed: string) {
  const text = typed.trim().replace(/\s+/g, " ").toUpperCase()
  const parts = /^([A-Z]+)(\d{1,4})([A-Z]{0,2})$/.exec(
    text.replace(/[ -]/g, "")
  )
  return parts ? parts.slice(1).filter(Boolean).join(" ") : text
}

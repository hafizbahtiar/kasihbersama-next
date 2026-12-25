import { AppError } from "./app-error.ts"

/** As typed, without the commas in "85,000". "180,50" stays, and is refused. */
export const asNumber = (value: unknown) => {
  const text = typeof value === "string" ? value.trim() : ""
  return /^\d{1,3}(,\d{3})+(\.\d*)?$/.test(text)
    ? text.replaceAll(",", "")
    : text
}

/** Ringgit as typed, in sen. Null when empty. */
export function parseSen(value: unknown, code: string) {
  const text = asNumber(value)
  if (!text) {
    return null
  }
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(text)) {
    throw new AppError(code, "Isi jumlah dalam ringgit, contohnya 180.50.")
  }
  return Math.round(Number(text) * 100)
}

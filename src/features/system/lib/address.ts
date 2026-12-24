import { AppError } from "../../../shared/lib/app-error.ts"
import type { PostcodeInput } from "../types/system.ts"

/** As data.gov.my writes them. */
export const STATES = [
  "Johor",
  "Kedah",
  "Kelantan",
  "Melaka",
  "Negeri Sembilan",
  "Pahang",
  "Perak",
  "Perlis",
  "Pulau Pinang",
  "Sabah",
  "Sarawak",
  "Selangor",
  "Terengganu",
  "W.P. Kuala Lumpur",
  "W.P. Labuan",
  "W.P. Putrajaya",
]

export const isPostcode = (text: string) => /^\d{5}$/.test(text)

/** One line, without invisible or direction-changing characters. */
export const cleanText = (value: unknown) =>
  typeof value === "string"
    ? value
        .normalize("NFKC")
        .replace(/[\s\p{C}]+/gu, " ")
        .trim()
    : ""

/** The same for several lines, with at most one empty line in a row. */
export const cleanLines = (value: unknown) =>
  typeof value === "string"
    ? value
        .split(/\r\n|\r|\n/)
        .map(cleanText)
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
    : ""

export function parsePlace(raw: unknown): PostcodeInput {
  const fields = (raw ?? {}) as Record<string, unknown>
  const postcode = cleanText(fields.postcode)
  if (!isPostcode(postcode)) {
    throw new AppError("address.postcode.invalid", "Isi poskod dengan 5 angka.")
  }
  const city = cleanText(fields.city)
  if (!/\p{L}/u.test(city) || city.length > 60) {
    throw new AppError(
      "address.city.invalid",
      "Isi nama bandar, tidak lebih 60 aksara."
    )
  }
  const state = STATES.find((item) => item === fields.state)
  if (!state) {
    throw new AppError("address.state.invalid", "Pilih negeri.")
  }
  return { postcode, city, state }
}

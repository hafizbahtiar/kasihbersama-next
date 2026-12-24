import type { FamilyList, ItemInput } from "../types/list.ts"

/** What one counts by. Not gram or ml: "Kicap 500 ml" is one bottle. */
export const UNITS = [
  "kg",
  "liter",
  "biji",
  "ekor",
  "papan",
  "pek",
  "bungkus",
  "botol",
  "tin",
  "kotak",
  "beg",
  "ikat",
  "gulung",
] as const

export const MAX_QUANTITY = 9999
/** RM 99,999.99 */
export const MAX_PRICE_SEN = 9_999_999

const NUMBER = String.raw`(\d{1,4}(?:[.,]\d{1,3})?)`
const UNIT = `(${UNITS.join("|")})`
/** "2 kg gula" or "2x gula" */
const BEFORE = new RegExp(`^${NUMBER}\\s*(?:${UNIT}|x)\\s+(.+)$`, "i")
/** "Gula 2 kg" or "Gula 2x" */
const AFTER = new RegExp(`^(.+?)\\s+${NUMBER}\\s*(?:${UNIT}|x)$`, "i")
/** "Gula x2" */
const TIMES = new RegExp(`^(.+?)\\s+x\\s*${NUMBER}$`, "i")

export type TypedItem = Pick<ItemInput, "name"> & {
  /** Null when only a name was typed. */
  amount: Pick<ItemInput, "quantity" | "unit"> | null
}

function readItem(text: string): TypedItem {
  const typed = (name: string, quantity: string, unit?: string): TypedItem => {
    const value = parseDecimal(quantity)
    return value
      ? { name, amount: { quantity: value, unit: unit?.toLowerCase() ?? null } }
      : { name: text, amount: null }
  }
  const before = BEFORE.exec(text)
  if (before) {
    return typed(before[3], before[1], before[2])
  }
  const after = AFTER.exec(text)
  if (after) {
    return typed(after[1], after[2], after[3])
  }
  const times = TIMES.exec(text)
  return times ? typed(times[1], times[2]) : { name: text, amount: null }
}

/**
 * "Kicap, garam" is two things, but "Susu 1,5 kg" is one. An amount is only read
 * with its unit or an x, as "Milo 3 in 1" is a name.
 */
export const readItems = (text: string, hasAmounts: boolean): TypedItem[] =>
  text
    .split(/(?<!\d),|,(?!\d)/)
    .map((each) => each.trim())
    .filter(Boolean)
    .map((each) => (hasAmounts ? readItem(each) : { name: each, amount: null }))

/** "1.5" or "1,5". Null when it is not a number. */
export function parseDecimal(text: string) {
  const plain = text.trim().replace(",", ".")
  return /^\d+(\.\d+)?$/.test(plain) ? Number(plain) : null
}

/** "12.50" as sen. Null when empty, undefined when it is not a price. */
export function parsePrice(text: string) {
  const plain = text.replace(/^\s*rm/i, "").trim()
  if (!plain) {
    return null
  }
  const value = /^\d+([.,]\d{1,2})?$/.test(plain) ? parseDecimal(plain) : null
  return value === null ? undefined : Math.round(value * 100)
}

const QUANTITY = new Intl.NumberFormat("en-MY", { maximumFractionDigits: 3 })

/** "2 tin", or null for just one. */
export const amountOf = ({
  quantity,
  unit,
}: Pick<ItemInput, "quantity" | "unit">) =>
  unit
    ? `${QUANTITY.format(quantity)} ${unit}`
    : quantity === 1
      ? null
      : `${QUANTITY.format(quantity)}×`

/** Null without a price. */
export const costOf = ({
  quantity,
  priceSen,
}: Pick<ItemInput, "quantity" | "priceSen">) =>
  priceSen === null ? null : Math.round(quantity * priceSen)

export const totalOf = (
  items: Pick<ItemInput, "quantity" | "priceSen">[]
): number => items.reduce((sum, item) => sum + (costOf(item) ?? 0), 0)

export const isSameName = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase()

export const isFinished = ({ items }: FamilyList) =>
  items.length > 0 && items.every(({ doneAt }) => doneAt)

/** The one used last comes first. */
export const byLastChange = (a: FamilyList, b: FamilyList) =>
  b.changedAt.getTime() - a.changedAt.getTime()

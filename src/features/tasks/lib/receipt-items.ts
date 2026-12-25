import { AppError } from "../../../shared/lib/app-error.ts"
import { asNumber, parseSen } from "../../../shared/lib/parse-number.ts"
import type { ReceiptItem, ReceiptItemInput } from "../types/task.ts"
import { isCode, ITEM_CODES } from "./lhdn-codes.ts"

export const MAX_ITEMS = 100

export const itemSen = ({ quantity, priceSen }: ReceiptItem) =>
  priceSen === null ? null : Math.round(quantity * priceSen)

/** While typing: null as long as it is not a number yet. */
export function typedItemSen({ quantity, price }: ReceiptItemInput) {
  const total = Number(asNumber(quantity) || 1) * Number(asNumber(price)) * 100
  return asNumber(price) && Number.isFinite(total) ? Math.round(total) : null
}

const isEmpty = (item: Partial<ReceiptItemInput>) =>
  !item.name?.trim?.() && !item.quantity?.trim?.() && !item.price?.trim?.()

/** Null when nothing was listed. Rows left empty do not count. */
export function parseItems(raw: unknown): ReceiptItem[] | null {
  const items = (Array.isArray(raw) ? raw : [])
    .map((item) => (item ?? {}) as Partial<ReceiptItemInput>)
    .filter((item) => !isEmpty(item))
  if (items.length > MAX_ITEMS) {
    throw new AppError(
      "receipt.items.too_many",
      `Paling banyak ${MAX_ITEMS} barang dalam satu resit.`
    )
  }
  return items.length ? items.map(parseItem) : null
}

function parseItem(raw: Partial<ReceiptItemInput>): ReceiptItem {
  const name = String(raw.name ?? "")
    .replace(/[\s\p{C}]+/gu, " ")
    .trim()
  if (!name || name.length > 200) {
    throw new AppError("receipt.item.name", "Isi nama setiap barang.")
  }
  const quantity = asNumber(raw.quantity) || "1"
  if (!/^\d{1,4}(\.\d{1,3})?$/.test(quantity) || !Number(quantity)) {
    throw new AppError(
      "receipt.item.quantity",
      `Semak kuantiti ${name}. Contohnya 2 atau 1.5.`
    )
  }
  if (raw.code && !isCode(ITEM_CODES, raw.code)) {
    throw new AppError(
      "receipt.item.code",
      `Pilih kod ${name} daripada senarai.`
    )
  }
  return {
    name,
    quantity: Number(quantity),
    priceSen: parseSen(raw.price, "receipt.item.price"),
    ...(raw.code ? { code: raw.code } : {}),
  }
}

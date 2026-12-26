import type { Sale } from "../types/sale.ts"

/** Null when none was recorded, which is not the same as selling nothing. */
export const soldSen = (sales: Pick<Sale, "amountSen">[]) =>
  sales.length ? sales.reduce((sum, { amountSen }) => sum + amountSen, 0) : null

/**
 * What to show for a month or a year. Without sales it is only what was spent,
 * or someone who does not record them would be told of a loss.
 */
export function resultOf(sold: number | null, spent: number) {
  if (sold === null) {
    return { label: "Belanja", sen: spent, isLoss: false }
  }
  const isLoss = sold < spent
  return {
    label: isLoss ? "Anggaran rugi" : "Anggaran untung",
    sen: Math.abs(sold - spent),
    isLoss,
  }
}

export const saleTitle = ({ note }: Pick<Sale, "note">) => note ?? "Jualan"

import { formatSen } from "@/shared/lib/format-money"

import { totalOf } from "../lib/items"
import type { ListItem } from "../types/list"

/** What is in the trolley, and what all of it will cost. */
export function ListTotal({
  open,
  done,
}: {
  open: ListItem[]
  done: ListItem[]
}) {
  const all = [...open, ...done]
  const unpriced = all.filter(({ priceSen }) => priceSen === null).length

  return (
    <div className="space-y-1">
      <dl className="flex items-end justify-between gap-4">
        <div>
          <dt className="text-sm text-muted-foreground">Dalam troli</dt>
          <dd className="text-2xl font-semibold tracking-tight tabular-nums">
            {formatSen(totalOf(done))}
          </dd>
        </div>
        <div className="text-right">
          <dt className="text-sm text-muted-foreground">Semua</dt>
          <dd className="text-lg font-medium text-muted-foreground tabular-nums">
            {formatSen(totalOf(all))}
          </dd>
        </div>
      </dl>
      {unpriced ? (
        <p className="text-xs text-muted-foreground">
          {unpriced === all.length
            ? "Belum ada harga. Tekan Harga pada barang."
            : `${unpriced} barang belum ada harga.`}
        </p>
      ) : null}
    </div>
  )
}

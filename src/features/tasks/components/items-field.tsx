"use client"

import { PlusIcon, XIcon } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import { formatSen } from "@/shared/lib/format-money"

import { ITEM_CODES } from "../lib/lhdn-codes"
import { MAX_ITEMS, typedItemSen } from "../lib/receipt-items"
import type { ReceiptItemInput } from "../types/task"

/** `id` keeps each row its own while others are removed. */
export type ItemRow = ReceiptItemInput & { id: string }

export const newRow = (
  item: ReceiptItemInput = { name: "", quantity: "1", price: "" }
): ItemRow => ({ ...item, id: crypto.randomUUID() })

/** What was bought. On a phone the name has a line of its own. */
export function ItemsField({
  rows,
  hasCodes,
  onChange,
}: {
  rows: ItemRow[]
  /** Also asks for LHDN's classification of each. */
  hasCodes: boolean
  onChange: (rows: ItemRow[]) => void
}) {
  const edit = (id: string, change: Partial<ReceiptItemInput>) =>
    onChange(rows.map((row) => (row.id === id ? { ...row, ...change } : row)))
  const add = (
    <Button
      variant={rows.length ? "ghost" : "outline"}
      className="self-start"
      isDisabled={rows.length >= MAX_ITEMS}
      onPress={() => onChange([...rows, newRow()])}
    >
      <PlusIcon data-icon="inline-start" />
      {rows.length ? "Tambah barang" : "Senaraikan barang (pilihan)"}
    </Button>
  )
  if (!rows.length) {
    return add
  }

  return (
    <div role="group" aria-label="Barang" className="flex flex-col gap-2">
      <div className={`${GRID} hidden text-sm font-medium sm:grid`}>
        <span>Barang</span>
        <span>Kuantiti</span>
        <span>Harga (RM)</span>
        <span className="text-right">Jumlah</span>
      </div>
      <ul className="divide-y sm:space-y-2 sm:divide-y-0">
        {rows.map((row, index) => {
          const about = row.name.trim() || `barang ${index + 1}`
          const total = typedItemSen(row)
          return (
            <li key={row.id} className={`${GRID} grid py-3 sm:py-0`}>
              <Input
                aria-label={`Nama barang ${index + 1}`}
                placeholder="Nama barang"
                autoComplete="off"
                maxLength={200}
                value={row.name}
                onChange={(event) => edit(row.id, { name: event.target.value })}
                className="col-span-3 sm:col-span-1"
              />
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Buang ${about}`}
                onPress={() => onChange(rows.filter(({ id }) => id !== row.id))}
                className="sm:order-last"
              >
                <XIcon />
              </Button>
              <Input
                aria-label={`Kuantiti ${about}`}
                placeholder="1"
                inputMode="decimal"
                autoComplete="off"
                maxLength={8}
                value={row.quantity}
                onChange={(event) =>
                  edit(row.id, { quantity: event.target.value })
                }
              />
              <Input
                aria-label={`Harga seunit ${about}, dalam ringgit`}
                placeholder="Harga"
                inputMode="decimal"
                autoComplete="off"
                maxLength={12}
                value={row.price}
                onChange={(event) =>
                  edit(row.id, { price: event.target.value })
                }
              />
              <span className="text-right text-sm whitespace-nowrap tabular-nums">
                {total === null ? "-" : formatSen(total)}
              </span>
              {hasCodes ? (
                <Select
                  aria-label={`Kod LHDN ${about}`}
                  className="order-last col-span-full w-full"
                  value={row.code || NO_CODE}
                  onChange={(code) =>
                    edit(row.id, {
                      code: code === NO_CODE ? undefined : String(code),
                    })
                  }
                >
                  <SelectTrigger size="sm" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    <SelectItem id={NO_CODE}>Tiada kod LHDN</SelectItem>
                    {ITEM_CODES.map(({ value, label }) => (
                      <SelectItem key={value} id={value}>
                        {`${value} ${label}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : null}
            </li>
          )
        })}
      </ul>
      {add}
    </div>
  )
}

const NO_CODE = "none"

const GRID =
  "grid-cols-[4rem_minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_4.5rem_5.5rem_5.5rem_2rem]"

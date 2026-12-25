"use client"

import { useState } from "react"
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

import { TAX_TYPES } from "../lib/lhdn-codes"
import { countTaxes, MAX_TAXES } from "../lib/receipt-details"
import { typedItemSen } from "../lib/receipt-items"
import type { ReceiptTaxInput } from "../types/task"

/** A choice cannot be empty. */
const NONE = "none"

/** Every tax printed on a receipt. Sent as JSON, under `name`. */
export function TaxesField({
  name,
  defaultValue,
}: {
  name: string
  defaultValue: ReceiptTaxInput[]
}) {
  const [rows, setRows] = useState(() =>
    defaultValue.map((tax) => ({ ...tax, id: crypto.randomUUID() }))
  )
  const edit = (id: string, change: Partial<ReceiptTaxInput>) =>
    setRows(rows.map((row) => (row.id === id ? { ...row, ...change } : row)))
  const totalSen = rows.reduce(
    (sum, { amount }) =>
      sum + (typedItemSen({ name: "", quantity: "1", price: amount }) ?? 0),
    0
  )

  return (
    <div role="group" aria-label="Cukai" className="flex flex-col gap-2">
      <p className="text-sm font-medium">Cukai</p>
      {rows.length ? (
        <ul className="space-y-3 sm:space-y-2">
          {rows.map((row, index) => {
            const about = `cukai ${index + 1}`
            return (
              <li
                key={row.id}
                className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2rem] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_5rem_7rem_2rem]"
              >
                <Select
                  aria-label={`Jenis ${about}`}
                  className="col-span-2 w-full sm:col-span-1"
                  value={row.type || NONE}
                  onChange={(type) =>
                    edit(row.id, { type: type === NONE ? "" : String(type) })
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem id={NONE}>Jenis tidak dinyatakan</SelectItem>
                    {TAX_TYPES.map(({ value, label }) => (
                      <SelectItem key={value} id={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Buang ${about}`}
                  onPress={() =>
                    setRows(rows.filter(({ id }) => id !== row.id))
                  }
                  className="sm:order-last"
                >
                  <XIcon />
                </Button>
                <Input
                  aria-label={`Kadar ${about}, dalam peratus`}
                  placeholder="Kadar %"
                  inputMode="decimal"
                  autoComplete="off"
                  maxLength={6}
                  value={row.rate}
                  onChange={(event) =>
                    edit(row.id, { rate: event.target.value })
                  }
                />
                <Input
                  aria-label={`Jumlah ${about}, dalam ringgit`}
                  placeholder="Jumlah (RM)"
                  inputMode="decimal"
                  autoComplete="off"
                  maxLength={12}
                  value={row.amount}
                  onChange={(event) =>
                    edit(row.id, { amount: event.target.value })
                  }
                />
              </li>
            )
          })}
        </ul>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          variant={rows.length ? "ghost" : "outline"}
          isDisabled={rows.length >= MAX_TAXES}
          onPress={() =>
            setRows([
              ...rows,
              { type: "", rate: "", amount: "", id: crypto.randomUUID() },
            ])
          }
        >
          <PlusIcon data-icon="inline-start" />
          Tambah cukai
        </Button>
        {rows.length ? (
          <p className="text-sm text-muted-foreground">
            {countTaxes(rows)}. Jumlah{" "}
            <span className="text-foreground tabular-nums">
              {formatSen(totalSen)}
            </span>
          </p>
        ) : null}
      </div>
      <Input
        type="hidden"
        name={name}
        className="hidden"
        value={JSON.stringify(
          rows.map(({ type, rate, amount }) => ({ type, rate, amount }))
        )}
      />
    </div>
  )
}

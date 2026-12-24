"use client"

import { useId, useState } from "react"
import { MinusIcon, PlusIcon, Trash2Icon } from "lucide-react"

import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { ChoiceField } from "@/shared/components/form/choice-field"
import { TextField } from "@/shared/components/form/text-field"
import { Button } from "@/shared/components/ui/button"
import { Field, FieldLabel } from "@/shared/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/shared/components/ui/input-group"
import { AppError } from "@/shared/lib/app-error"
import { formatSen } from "@/shared/lib/format-money"

import {
  costOf,
  MAX_PRICE_SEN,
  MAX_QUANTITY,
  parseDecimal,
  parsePrice,
  UNITS,
} from "../lib/items"
import type { ItemInput, ListItem } from "../types/list"

const NO_UNIT = "none"

export function EditItem({
  item,
  hasPrice,
  onClose,
  onSave,
  onRemove,
}: {
  item: ListItem
  hasPrice: boolean
  onClose: () => void
  onSave: (input: ItemInput) => void
  onRemove: () => void
}) {
  const quantityId = useId()
  const [quantity, setQuantity] = useState(String(item.quantity))
  const [unit, setUnit] = useState(item.unit ?? NO_UNIT)
  const [price, setPrice] = useState(
    item.priceSen === null ? "" : (item.priceSen / 100).toFixed(2)
  )
  const count = parseDecimal(quantity)
  const priceSen = parsePrice(price)
  const cost =
    count && priceSen != null ? costOf({ quantity: count, priceSen }) : null
  const step = (by: number) =>
    setQuantity(
      String(Math.min(MAX_QUANTITY, Math.max(1, Math.round((count ?? 0) + by))))
    )

  return (
    <FormDialog
      title={item.name}
      description={
        item.doneBy
          ? `Ditanda oleh ${item.doneBy.name}.`
          : "Semua yang melihat senarai ini nampak perubahannya."
      }
      submitLabel="Simpan"
      errorTitle="Tidak disimpan"
      onClose={onClose}
      onSubmit={async (form) => {
        const name = String(form.get("name")).trim()
        if (!name) {
          throw new AppError("list.item.invalid", "Isi nama perkara.")
        }
        if (!count || count > MAX_QUANTITY) {
          throw new AppError(
            "list.quantity.invalid",
            `Isi jumlah lebih daripada 0, paling banyak ${MAX_QUANTITY}.`
          )
        }
        if (priceSen === undefined || (priceSen ?? 0) > MAX_PRICE_SEN) {
          throw new AppError("list.price.invalid", "Isi harga seperti 12.50.")
        }
        onSave({
          name,
          quantity: count,
          unit: unit === NO_UNIT ? null : unit,
          priceSen,
        })
      }}
    >
      <TextField
        label="Nama"
        name="name"
        defaultValue={item.name}
        maxLength={200}
        required
      />
      {hasPrice ? (
        <>
          <div className="grid grid-cols-2 gap-4">
            <Field>
              <FieldLabel htmlFor={quantityId}>Jumlah</FieldLabel>
              <InputGroup>
                <InputGroupAddon>
                  <InputGroupButton
                    size="icon-sm"
                    aria-label="Kurangkan"
                    isDisabled={(count ?? 0) <= 1}
                    onPress={() => step(-1)}
                  >
                    <MinusIcon />
                  </InputGroupButton>
                </InputGroupAddon>
                <InputGroupInput
                  id={quantityId}
                  name="quantity"
                  inputMode="decimal"
                  autoComplete="off"
                  maxLength={8}
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  className="px-0 text-center tabular-nums"
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-sm"
                    aria-label="Tambah satu"
                    onPress={() => step(1)}
                  >
                    <PlusIcon />
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
            </Field>
            <ChoiceField
              label="Unit"
              name="unit"
              defaultValue={unit}
              onChange={setUnit}
              options={[
                { value: NO_UNIT, label: "Tiada" },
                ...UNITS.map((each) => ({ value: each, label: each })),
              ]}
            />
          </div>
          <TextField
            label={
              unit === NO_UNIT
                ? "Harga satu, RM (pilihan)"
                : `Harga satu ${unit}, RM (pilihan)`
            }
            name="price"
            inputMode="decimal"
            placeholder="0.00"
            maxLength={12}
            value={price}
            onChange={(event) => setPrice(event.target.value)}
          />
          <p
            aria-live="polite"
            className="flex items-baseline justify-between rounded-lg bg-muted px-4 py-3"
          >
            <span className="text-sm text-muted-foreground">Jumlah harga</span>
            <span className="text-lg font-semibold tabular-nums">
              {cost === null ? "-" : formatSen(cost)}
            </span>
          </p>
        </>
      ) : null}
      <Button
        variant="ghost"
        className="text-destructive hover:text-destructive pointer-coarse:h-11"
        onPress={onRemove}
      >
        <Trash2Icon data-icon="inline-start" />
        Buang daripada senarai
      </Button>
    </FormDialog>
  )
}

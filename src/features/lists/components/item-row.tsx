"use client"

import { PencilIcon, PlusIcon } from "lucide-react"

import { UserAvatar } from "@/shared/components/avatar/user-avatar"
import { Button } from "@/shared/components/ui/button"
import { Checkbox } from "@/shared/components/ui/checkbox"
import { Field, FieldLabel } from "@/shared/components/ui/field"
import { formatSen } from "@/shared/lib/format-money"
import { cn } from "@/shared/lib/utils"

import { amountOf, costOf } from "../lib/items"
import type { ListItem } from "../types/list"

/** Of its box, to move the keyboard there. */
export const boxId = (item: ListItem) => `item-${item.id}`

/** Two targets: the name ticks it, and what it costs opens it. */
export function ItemRow({
  item,
  hasPrice,
  canChange,
  onTick,
  onEdit,
}: {
  item: ListItem
  hasPrice: boolean
  canChange: boolean
  onTick: (isDone: boolean) => void
  onEdit: () => void
}) {
  const isDone = item.doneAt !== null
  const amount = hasPrice ? amountOf(item) : null
  const cost = hasPrice ? costOf(item) : null
  const eachPrice =
    item.priceSen !== null && amount ? formatSen(item.priceSen) : null

  return (
    <li className="flex items-center gap-1">
      <Field orientation="horizontal" className="min-w-0 flex-1 gap-0">
        <Checkbox
          id={boxId(item)}
          isSelected={isDone}
          // Not disabled, which would make the list hard to read.
          isReadOnly={!canChange}
          onChange={onTick}
          className="size-6 rounded-full border-2 border-muted-foreground/50"
        />
        <FieldLabel
          htmlFor={boxId(item)}
          className="flex min-h-14 w-full min-w-0 flex-1 items-center gap-3 py-2 pl-3 font-normal"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-0.5 @xl/list:flex-row @xl/list:items-center @xl/list:gap-4">
            <span
              className={cn(
                "min-w-0 text-base leading-snug wrap-anywhere @xl/list:flex-1",
                isDone && "text-muted-foreground line-through"
              )}
            >
              {item.name}
            </span>
            {amount ? (
              <span className="text-sm text-muted-foreground tabular-nums">
                {amount}
                {eachPrice ? ` @ ${eachPrice}` : null}
              </span>
            ) : null}
          </span>
          {item.doneBy ? (
            <span title={item.doneBy.name}>
              <span className="sr-only">, ditanda oleh {item.doneBy.name}</span>
              <UserAvatar {...item.doneBy} className="size-6 text-[0.625rem]" />
            </span>
          ) : null}
        </FieldLabel>
      </Field>
      {canChange ? (
        <Button
          variant="ghost"
          aria-label={
            cost === null
              ? `Sunting ${item.name}`
              : `Sunting ${item.name}, ${formatSen(cost)}`
          }
          className={cn(
            "-mr-2 h-11 min-w-11 justify-end px-2 text-base tabular-nums",
            // So the amounts before them line up.
            hasPrice && "@xl/list:min-w-32",
            cost === null
              ? "text-sm font-normal text-muted-foreground"
              : isDone && "text-muted-foreground"
          )}
          onPress={onEdit}
        >
          {cost !== null ? (
            formatSen(cost)
          ) : hasPrice ? (
            <>
              <PlusIcon />
              Harga
            </>
          ) : (
            <PencilIcon />
          )}
        </Button>
      ) : cost !== null ? (
        <span className="text-base font-medium tabular-nums">
          {formatSen(cost)}
        </span>
      ) : null}
    </li>
  )
}

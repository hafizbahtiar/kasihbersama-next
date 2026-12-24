"use client"

import { ListChecksIcon, ShoppingCartIcon } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import { formatSen } from "@/shared/lib/format-money"
import { cn } from "@/shared/lib/utils"

import { isFinished, totalOf } from "../lib/items"
import type { FamilyList } from "../types/list"

export function ListCard({
  list,
  place,
  isOpened,
  onOpen,
}: {
  list: FamilyList
  /** Whose it is, where lists of several places are shown. */
  place: string | null
  isOpened: boolean
  onOpen: () => void
}) {
  const open = list.items.filter(({ doneAt }) => !doneAt)
  const count = list.items.length
  const done = count - open.length
  const total = totalOf(list.items)
  const Icon = list.type === "shopping" ? ShoppingCartIcon : ListChecksIcon

  return (
    <Button
      variant="outline"
      aria-current={isOpened ? "true" : undefined}
      className={cn(
        "h-auto w-full items-start justify-start gap-3 rounded-xl p-3 text-left font-normal whitespace-normal",
        isOpened && "@2xl:border-primary @2xl:bg-primary/5"
      )}
      onPress={onOpen}
    >
      <span
        className={cn(
          "grid size-10 shrink-0 place-content-center rounded-lg",
          isFinished(list)
            ? "bg-muted text-muted-foreground"
            : "bg-brand/10 text-brand"
        )}
      >
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1 space-y-0.5">
        <span className="flex items-baseline gap-2">
          <span
            title={list.title}
            className="min-w-0 flex-1 truncate text-base font-medium"
          >
            {list.title}
          </span>
          {total ? (
            <span className="text-sm tabular-nums">{formatSen(total)}</span>
          ) : null}
        </span>
        {place ? (
          <span className="block truncate text-xs text-muted-foreground">
            {place}
          </span>
        ) : null}
        <span className="block truncate text-sm text-muted-foreground">
          {open.length
            ? open.map(({ name }) => name).join(", ")
            : count
              ? "Semua sudah"
              : "Masih kosong"}
        </span>
        {open.length ? (
          <span className="flex items-center gap-3 pt-1.5">
            <span
              aria-hidden
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
            >
              <span
                className="block h-full rounded-full bg-brand"
                style={{ width: `${(done / count) * 100}%` }}
              />
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {done} daripada {count}
            </span>
          </span>
        ) : null}
      </span>
    </Button>
  )
}

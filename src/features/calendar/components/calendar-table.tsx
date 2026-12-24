"use client"

import type { ReactNode } from "react"
import { CalendarDaysIcon } from "lucide-react"

import { canDoTasks } from "@/features/circles/lib/permissions"
import type { CircleColor } from "@/features/circles/types/circle"
import { CellText } from "@/shared/components/data-table/cell-text"
import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import {
  TableActionButton,
  TableActions,
} from "@/shared/components/data-table/table-actions"
import { LinkButton } from "@/shared/components/ui/button"
import { cn } from "@/shared/lib/utils"

import { formatShortDay, UPCOMING_DAYS } from "../lib/calendar"
import { KINDS } from "../lib/kinds"
import type { CalendarItem, CalendarRange } from "../types/calendar"
import { canRemove, type EventRef } from "./event-dialogs"
import { colorOf, KindIcon } from "./item-chip"

const KIND_FILTER = {
  columnId: "kind",
  label: "Jenis",
  options: Object.values(KINDS).map(({ label }) => ({ value: label, label })),
}

const helper = createDataTableColumnHelper<CalendarItem>()

export function CalendarTable({
  colors,
  userId,
  range = "month",
  summary,
  items,
  isBusy,
  onAdd,
  onEdit,
  onRemove,
}: {
  /** Set for all circles at once. Says which one each thing is from. */
  colors?: Record<string, CircleColor>
  userId: string
  range?: CalendarRange
  /** A heading. Set where only coming events are shown, without the controls. */
  summary?: ReactNode
  items: CalendarItem[]
  isBusy: boolean
  onAdd?: () => void
  onEdit: (change: EventRef) => void
  onRemove: (change: EventRef) => void
}) {
  const period = range === "week" ? "minggu ini" : "bulan ini"

  const columns = helper.columns([
    // When it began, which may be before this month.
    helper.accessor(({ event, day }) => event?.day ?? day, {
      id: "day",
      header: "Tarikh",
      cell: ({ getValue }) => formatShortDay(getValue()),
    }),
    helper.accessor(({ title, note }) => `${title} ${note}`, {
      id: "title",
      header: "Perkara",
      enableSorting: false,
      cell: ({ row: { original: item } }) => (
        <div className="max-w-96 min-w-40 whitespace-normal">
          <p className="wrap-break-word">{item.title}</p>
          <p className="wrap-break-word text-muted-foreground">{item.note}</p>
        </div>
      ),
    }),
    ...(summary
      ? []
      : [
          helper.accessor(({ kind }) => KINDS[kind].label, {
            id: "kind",
            header: "Jenis",
            filterFn: "equalsString",
            cell: ({ row, getValue }) => (
              <span className="flex items-center gap-1.5">
                <KindIcon kind={row.original.kind} />
                {getValue()}
              </span>
            ),
          }),
        ]),
    ...(colors
      ? [
          helper.accessor(({ circle }) => circle?.name ?? "Milik saya", {
            id: "circle",
            header: "Circle",
            cell: ({ row: { original }, getValue }) => (
              <span className="flex items-center gap-2">
                <span
                  className={cn(
                    "size-2 shrink-0 rounded-full",
                    colorOf(original, colors)?.dot ?? "bg-muted-foreground"
                  )}
                />
                <CellText>{getValue()}</CellText>
              </span>
            ),
          }),
        ]
      : []),
    helper.display({
      id: "action",
      header: () => <span className="flex justify-end">Tindakan</span>,
      enableSorting: false,
      cell: ({ row: { original: item } }) => {
        const { circle, event, href } = item
        if (!circle || !event) {
          return (
            <TableActions>
              <LinkButton
                href={href}
                variant="outline"
                size="sm"
                className="px-2"
                aria-label={`Buka: ${item.title}`}
              >
                Buka
              </LinkButton>
            </TableActions>
          )
        }
        return canDoTasks(circle.role) ? (
          <TableActions>
            <TableActionButton
              isDisabled={isBusy}
              aria-label={`Sunting: ${item.title}`}
              onPress={() => onEdit({ circle, event })}
            >
              Sunting
            </TableActionButton>
            {canRemove({ circle, event }, userId) ? (
              <TableActionButton
                tone="danger"
                isDisabled={isBusy}
                aria-label={`Buang: ${item.title}`}
                onPress={() => onRemove({ circle, event })}
              >
                Buang
              </TableActionButton>
            ) : null}
          </TableActions>
        ) : null
      },
    }),
  ])

  return (
    <DataTable
      columns={columns}
      data={items}
      getRowId={(item) => item.id}
      pageSize={20}
      searchPlaceholder={`Cari dalam ${period}...`}
      filter={summary ? undefined : KIND_FILTER}
      toolbarStart={summary}
      paginate={!summary}
      searchable={!summary}
      onAdd={onAdd}
      addLabel="Tambah acara"
      showColumnToggle={false}
      emptyIcon={<CalendarDaysIcon />}
      emptyTitle={
        summary ? "Tiada acara dalam masa terdekat" : `Tiada apa-apa ${period}`
      }
      emptyDescription={
        summary
          ? `Acara dalam ${UPCOMING_DAYS} hari akan datang muncul di sini.`
          : "Acara, tugasan bertarikh, giliran dan tarikh kenderaan yang dikongsi muncul di sini."
      }
    />
  )
}

"use client"

import type { ReactNode } from "react"
import { CalendarDaysIcon, PencilIcon, Trash2Icon } from "lucide-react"

import type { CircleColor } from "@/features/circles/types/circle"
import { CellText } from "@/shared/components/data-table/cell-text"
import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import { TableActions } from "@/shared/components/data-table/table-actions"
import { cn } from "@/shared/lib/utils"

import { formatShortDay, ownerLabel, UPCOMING_DAYS } from "../lib/calendar"
import { canEdit, canRemove } from "../lib/event-rights"
import { KINDS, typeOf } from "../lib/kinds"
import { LABELS } from "../lib/labels"
import type { CalendarItem, CalendarRange, EventRef } from "../types/calendar"
import { colorOf, TypeIcon } from "./item-chip"

const KIND_FILTER = {
  columnId: "kind",
  label: "Jenis",
  options: Object.values({ ...KINDS, ...LABELS }).map(({ label }) => ({
    value: label,
    label,
  })),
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
  onOpen,
  onEdit,
  onRemove,
}: {
  /** Says which circle each thing is from. Not needed within one. */
  colors?: Record<string, CircleColor>
  userId: string
  range?: CalendarRange
  /** A heading. Set where only coming events are shown, without the controls. */
  summary?: ReactNode
  items: CalendarItem[]
  isBusy: boolean
  onAdd?: () => void
  onOpen: (item: CalendarItem) => void
  onEdit: (refs: EventRef[]) => void
  onRemove: (refs: EventRef[]) => void
}) {
  const period = range === "week" ? "minggu ini" : "bulan ini"

  const columns = helper.columns([
    // When it began, which may be before this month.
    helper.accessor(({ refs, day }) => refs?.[0].event.day ?? day, {
      id: "day",
      header: "Tarikh",
      cell: ({ getValue }) => formatShortDay(getValue()),
    }),
    helper.accessor(
      ({ title, note, refs }) =>
        `${title} ${note} ${refs?.[0].event.notes ?? ""}`,
      {
        id: "title",
        header: "Perkara",
        enableSorting: false,
        cell: ({ row: { original: item } }) => (
          <div className="max-w-96 min-w-40 whitespace-normal">
            <p className="wrap-break-word">{item.title}</p>
            <p className="wrap-break-word text-muted-foreground">{item.note}</p>
          </div>
        ),
      }
    ),
    ...(summary
      ? []
      : [
          helper.accessor((item) => typeOf(item).label, {
            id: "kind",
            header: "Jenis",
            // "Acara" is every event, also those with a label.
            filterFn: ({ original }, _, value) =>
              [KINDS[original.kind].label, typeOf(original).label].includes(
                value
              ),
            cell: ({ row, getValue }) => (
              <span className="flex items-center gap-1.5">
                <TypeIcon item={row.original} />
                {getValue()}
              </span>
            ),
          }),
        ]),
    ...(colors
      ? [
          helper.accessor(ownerLabel, {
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
        const editable = (item.refs ?? []).filter(canEdit)
        const removable = (item.refs ?? []).filter((ref) =>
          canRemove(ref, userId)
        )
        return editable.length ? (
          <TableActions
            about={item.title}
            actions={[
              {
                label: "Sunting",
                icon: PencilIcon,
                isDisabled: isBusy,
                onPress: () => onEdit(editable),
              },
              removable.length > 0 && {
                label: "Buang",
                icon: Trash2Icon,
                tone: "danger",
                isDisabled: isBusy,
                onPress: () => onRemove(removable),
              },
            ]}
          />
        ) : null
      },
    }),
  ])

  return (
    <DataTable
      columns={columns}
      data={items}
      getRowId={(item) => item.id}
      onRowOpen={onOpen}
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

"use client"

import { useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { CalendarDaysIcon } from "lucide-react"

import {
  canDoTasks,
  canManagePersons,
} from "@/features/circles/lib/permissions"
import type { Circle } from "@/features/circles/types/circle"
import { ChoiceField } from "@/shared/components/form/choice-field"
import { CellText } from "@/shared/components/data-table/cell-text"
import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import {
  TableActionButton,
  TableActions,
} from "@/shared/components/data-table/table-actions"
import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { LinkButton } from "@/shared/components/ui/button"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"

import {
  addEventAction,
  editEventAction,
  removeEventAction,
} from "../actions/event-actions"
import { calendarPath, formatShortDay } from "../lib/calendar"
import { KINDS } from "../lib/kinds"
import type { CalendarItem, CalendarView, FamilyEvent } from "../types/calendar"
import { EventFields, readEventFields } from "./event-fields"
import { KindDot } from "./kind-dot"

const KIND_FILTER = {
  columnId: "kind",
  label: "Jenis",
  options: Object.values(KINDS).map(({ label }) => ({ value: label, label })),
}

const helper = createDataTableColumnHelper<CalendarItem>()

type Dialog =
  | { kind: "add" }
  | { kind: "edit" | "remove"; circle: Circle; event: FamilyEvent }

export function CalendarTable({
  base,
  circles,
  isAll,
  userId,
  days,
  view,
  items,
  newDay,
  onSaved,
  heading,
}: {
  /** The address without its query. */
  base: string
  /** One for a circle's own calendar. */
  circles: Circle[]
  /** Says which circle each thing is from. */
  isAll?: boolean
  userId: string
  days: string[]
  view: CalendarView
  items: CalendarItem[]
  /** The date a new event starts with. */
  newDay: string
  onSaved?: (day: string) => void
  /** Set for one day, which needs no search or date column. */
  heading?: ReactNode
}) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [dialog, setDialog] = useState<Dialog>()
  const writable = circles.filter(({ role }) => canDoTasks(role))
  const close = () => setDialog(undefined)
  const editing = dialog?.kind === "edit" ? dialog : undefined
  const removing = dialog?.kind === "remove" ? dialog : undefined

  const columns = helper.columns([
    ...(heading
      ? []
      : [
          helper.accessor("day", {
            header: "Tarikh",
            cell: ({ getValue }) => formatShortDay(getValue()),
          }),
        ]),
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
    helper.accessor(({ kind }) => KINDS[kind].label, {
      id: "kind",
      header: "Jenis",
      filterFn: "equalsString",
      cell: ({ row, getValue }) => (
        <span className="flex items-center gap-1.5">
          <KindDot kind={row.original.kind} />
          {getValue()}
        </span>
      ),
    }),
    ...(isAll
      ? [
          helper.accessor(({ circle }) => circle?.name ?? "Milik saya", {
            id: "circle",
            header: "Circle",
            cell: ({ getValue }) => <CellText>{getValue()}</CellText>,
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
              onPress={() => setDialog({ kind: "edit", circle, event })}
            >
              Sunting
            </TableActionButton>
            {event.createdBy === userId || canManagePersons(circle.role) ? (
              <TableActionButton
                tone="danger"
                isDisabled={isBusy}
                aria-label={`Buang: ${item.title}`}
                onPress={() => setDialog({ kind: "remove", circle, event })}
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
    <>
      <DataTable
        columns={columns}
        data={items}
        getRowId={(item) => item.id}
        pageSize={20}
        toolbarStart={heading}
        paginate={!heading}
        searchable={!heading}
        searchPlaceholder="Cari dalam bulan ini..."
        filter={heading ? undefined : KIND_FILTER}
        onAdd={writable.length ? () => setDialog({ kind: "add" }) : undefined}
        addLabel="Tambah acara"
        showColumnToggle={false}
        emptyIcon={<CalendarDaysIcon />}
        emptyTitle={
          heading ? "Tiada apa-apa pada hari ini" : "Tiada apa-apa bulan ini"
        }
        emptyDescription="Acara, tugasan bertarikh, giliran dan tarikh kenderaan yang dikongsi muncul di sini."
      />
      {dialog?.kind === "add" || editing ? (
        <FormDialog
          title={editing ? "Sunting acara" : "Tambah acara"}
          description={
            editing && isAll
              ? `Semua ahli ${editing.circle.name} boleh melihatnya.`
              : "Semua ahli circle boleh melihatnya."
          }
          submitLabel={editing ? "Simpan" : "Tambah"}
          errorTitle={editing ? "Tidak disimpan" : "Tidak ditambah"}
          onClose={close}
          onSubmit={async (form) => {
            const input = readEventFields(form)
            await unwrap(
              editing
                ? editEventAction(editing.circle.id, editing.event.id, input)
                : addEventAction(
                    String(form.get("circleId") ?? writable[0].id),
                    input
                  )
            )
            close()
            if (days.includes(input.day)) {
              onSaved?.(input.day)
              router.refresh()
            } else {
              // Go where it went, or it seems lost.
              router.push(calendarPath(base, input.day, view))
            }
          }}
        >
          {!editing && writable.length > 1 ? (
            <ChoiceField
              label="Circle"
              name="circleId"
              defaultValue={writable[0].id}
              options={writable.map(({ id, name }) => ({
                value: id,
                label: name,
              }))}
            />
          ) : null}
          <EventFields event={editing?.event} day={newDay} />
        </FormDialog>
      ) : null}
      <ConfirmDialog
        isOpen={removing !== undefined}
        onOpenChange={close}
        title={`Buang ${removing?.event.title}?`}
        description="Acara ini dibuang untuk semua ahli dan tidak boleh dipulihkan."
        confirmLabel="Buang"
        variant="destructive"
        onConfirm={() => {
          if (removing) {
            void run(
              () =>
                unwrap(
                  removeEventAction(removing.circle.id, removing.event.id)
                ),
              "Acara dibuang."
            )
          }
        }}
      />
    </>
  )
}

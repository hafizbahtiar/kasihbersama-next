"use client"

import { useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { CalendarDaysIcon } from "lucide-react"

import {
  canDoTasks,
  canManagePersons,
} from "@/features/circles/lib/permissions"
import type { Circle, CircleMember } from "@/features/circles/types/circle"
import type { Person } from "@/features/persons/types/person"
import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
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
import { StatusChip } from "@/shared/components/feedback/status-chip"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"

import {
  addShiftAction,
  editShiftAction,
  removeShiftAction,
  takeShiftAction,
} from "../actions/shift-actions"
import { dayName, formatHours, WEEKDAYS } from "../lib/week"
import type { Shift } from "../types/shift"
import { readShiftFields, ShiftFields } from "./shift-fields"

const DAY_FILTER = {
  columnId: "weekday",
  label: "Hari",
  options: WEEKDAYS.map(({ weekday, name }) => ({
    value: String(weekday),
    label: name,
  })),
}

const helper = createDataTableColumnHelper<Shift>()
const describe = (shift: Shift) =>
  `${dayName(shift.weekday)}, ${formatHours(shift)}, ${shift.personName}`

type Dialog = { kind: "add" } | { kind: "edit" | "remove"; shift: Shift }

export function ShiftsTable({
  circle,
  shifts,
  persons,
  members,
  userId,
  summary,
}: {
  circle: Circle
  shifts: Shift[]
  persons: Person[]
  members: CircleMember[]
  userId: string
  /** A heading. Set where only some records are shown, without the controls. */
  summary?: ReactNode
}) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [dialog, setDialog] = useState<Dialog>()
  const isHelper = canDoTasks(circle.role)
  const close = () => setDialog(undefined)
  const editing = dialog?.kind === "edit" ? dialog.shift : undefined
  const removing = dialog?.kind === "remove" ? dialog.shift : undefined

  const columns = helper.columns([
    // The number, so it sorts from Monday; the next column finds the name.
    helper.accessor((shift) => String(shift.weekday), {
      id: "weekday",
      header: "Hari",
      filterFn: "equalsString",
      cell: ({ row }) => dayName(row.original.weekday),
    }),
    helper.accessor(describe, {
      id: "hours",
      header: "Giliran",
      enableSorting: false,
      cell: ({ row: { original: shift } }) => (
        <div className="max-w-80 min-w-32 whitespace-normal">
          <p>{formatHours(shift)}</p>
          <p
            title={shift.personName}
            className="line-clamp-1 break-all text-muted-foreground"
          >
            Jaga {shift.personName}
          </p>
        </div>
      ),
    }),
    helper.accessor((shift) => shift.assigneeName ?? "Belum ada orang", {
      id: "who",
      header: "Siapa",
      cell: ({ row: { original: shift }, getValue }) =>
        shift.assigneeId ? (
          <CellText>{getValue()}</CellText>
        ) : isHelper ? (
          <TableActionButton
            isDisabled={isBusy}
            aria-label={`Saya jaga: ${describe(shift)}`}
            onPress={() =>
              void run(
                () => unwrap(takeShiftAction(circle.id, shift.id)),
                "Giliran ini kini milik anda."
              )
            }
          >
            Saya jaga
          </TableActionButton>
        ) : (
          <StatusChip label={getValue()} tone="attention" />
        ),
    }),
    ...(isHelper
      ? [
          helper.display({
            id: "action",
            header: () => <span className="flex justify-end">Tindakan</span>,
            enableSorting: false,
            cell: ({ row: { original: shift } }) => (
              <TableActions>
                <TableActionButton
                  isDisabled={isBusy}
                  aria-label={`Sunting: ${describe(shift)}`}
                  onPress={() => setDialog({ kind: "edit", shift })}
                >
                  Sunting
                </TableActionButton>
                {shift.createdBy === userId || canManagePersons(circle.role) ? (
                  <TableActionButton
                    tone="danger"
                    isDisabled={isBusy}
                    aria-label={`Buang: ${describe(shift)}`}
                    onPress={() => setDialog({ kind: "remove", shift })}
                  >
                    Buang
                  </TableActionButton>
                ) : null}
              </TableActions>
            ),
          }),
        ]
      : []),
  ])

  return (
    <>
      <DataTable
        columns={columns}
        data={shifts}
        getRowId={(shift) => shift.id}
        pageSize={20}
        toolbarStart={summary}
        paginate={!summary}
        searchable={!summary}
        searchPlaceholder="Cari giliran..."
        filter={summary ? undefined : DAY_FILTER}
        onAdd={
          isHelper && persons.length && !summary
            ? () => setDialog({ kind: "add" })
            : undefined
        }
        addLabel="Tambah giliran"
        showColumnToggle={false}
        emptyIcon={<CalendarDaysIcon />}
        emptyTitle={summary ? "Tiada giliran hari ini" : "Belum ada giliran"}
        emptyDescription={
          summary
            ? "Giliran yang bermula hari ini muncul di sini."
            : persons.length
              ? "Giliran berulang pada hari dan masa yang sama setiap minggu."
              : "Tambah orang yang dijaga dahulu, kemudian giliran menjaga mereka."
        }
      />
      <DialogPresence>
        {dialog?.kind === "add" || editing ? (
          <FormDialog
            title={editing ? "Sunting giliran" : "Tambah giliran"}
            description="Berulang setiap minggu. Semua ahli circle boleh melihatnya."
            submitLabel={editing ? "Simpan" : "Tambah"}
            errorTitle={editing ? "Tidak disimpan" : "Tidak ditambah"}
            onClose={close}
            onSubmit={async (form) => {
              const input = readShiftFields(form)
              await unwrap(
                editing
                  ? editShiftAction(
                      circle.id,
                      editing.id,
                      input,
                      editing.assigneeId
                    )
                  : addShiftAction(circle.id, input)
              )
              close()
              router.refresh()
            }}
          >
            <ShiftFields
              shift={editing}
              persons={persons}
              members={members}
              userId={userId}
            />
          </FormDialog>
        ) : null}
      </DialogPresence>
      <ConfirmDialog
        isOpen={removing !== undefined}
        onOpenChange={close}
        title="Buang giliran?"
        description={
          removing
            ? `${describe(removing)}. Dibuang daripada setiap minggu dan tidak boleh dipulihkan.`
            : ""
        }
        confirmLabel="Buang"
        variant="destructive"
        onConfirm={() => {
          if (removing) {
            void run(
              () => unwrap(removeShiftAction(circle.id, removing.id)),
              "Giliran dibuang."
            )
          }
        }}
      />
    </>
  )
}

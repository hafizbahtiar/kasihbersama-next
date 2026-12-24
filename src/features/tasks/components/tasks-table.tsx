"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ListChecksIcon } from "lucide-react"

import {
  canDoTasks,
  canManagePersons,
} from "@/features/circles/lib/permissions"
import type { Circle, CircleMember } from "@/features/circles/types/circle"
import type { Person } from "@/features/persons/types/person"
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
import {
  StatusChip,
  type StatusTone,
} from "@/shared/components/feedback/status-chip"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"
import { formatDate } from "@/shared/lib/format-date"

import {
  addTaskAction,
  completeTaskAction,
  editTaskAction,
  removeTaskAction,
  reopenTaskAction,
  takeTaskAction,
} from "../actions/task-actions"
import type { ListedTask, TaskStatus } from "../types/task"
import { readTaskFields, TaskFields } from "./task-fields"

const STATUS: Record<TaskStatus, { label: string; tone: StatusTone }> = {
  late: { label: "Lewat", tone: "critical" },
  unassigned: { label: "Belum ada orang", tone: "attention" },
  assigned: { label: "Ada orang", tone: "neutral" },
  done: { label: "Selesai", tone: "positive" },
}
const STATUS_FILTER = {
  columnId: "status",
  label: "Status",
  options: Object.entries(STATUS).map(([value, { label }]) => ({
    value,
    label,
  })),
}

const helper = createDataTableColumnHelper<ListedTask>()

type Dialog = { kind: "add" } | { kind: "edit" | "remove"; task: ListedTask }

export function TasksTable({
  circle,
  tasks,
  persons,
  members,
  userId,
}: {
  circle: Circle
  tasks: ListedTask[]
  persons: Person[]
  members: CircleMember[]
  userId: string
}) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [dialog, setDialog] = useState<Dialog>()
  const isHelper = canDoTasks(circle.role)
  const close = () => setDialog(undefined)
  const editing = dialog?.kind === "edit" ? dialog.task : undefined
  const removing = dialog?.kind === "remove" ? dialog.task : undefined

  // Few columns, so taking a task needs no scrolling on a phone.
  const columns = helper.columns([
    helper.accessor((task) => `${task.title} ${task.personName}`, {
      id: "title",
      header: "Tugasan",
      cell: ({ row: { original: task } }) => (
        <div className="max-w-80 min-w-36 whitespace-normal">
          <p className="wrap-break-word">{task.title}</p>
          <p className="text-muted-foreground">
            Untuk {task.personName}
            {task.dueOn
              ? `, ${formatDate(new Date(`${task.dueOn}T00:00:00+08:00`))}`
              : ""}
          </p>
        </div>
      ),
    }),
    helper.accessor(
      (task) =>
        (task.completedAt ? task.completedByName : task.assigneeName) ??
        "Tiada",
      {
        id: "who",
        header: "Siapa",
        cell: ({ row: { original: task }, getValue }) =>
          isHelper && !task.completedAt && !task.assigneeId ? (
            <TableActionButton
              isDisabled={isBusy}
              aria-label={`Saya buat: ${task.title}`}
              onPress={() =>
                void run(
                  () => unwrap(takeTaskAction(circle.id, task.id)),
                  "Tugasan ini kini milik anda."
                )
              }
            >
              Saya buat
            </TableActionButton>
          ) : (
            getValue()
          ),
      }
    ),
    helper.accessor("status", {
      header: "Status",
      filterFn: "equalsString",
      cell: ({ row }) => <StatusChip {...STATUS[row.original.status]} />,
    }),
    ...(isHelper
      ? [
          helper.display({
            id: "action",
            header: () => <span className="flex justify-end">Tindakan</span>,
            enableSorting: false,
            cell: ({ row: { original: task } }) => (
              <TableActions>
                {task.completedAt ? (
                  <TableActionButton
                    isDisabled={isBusy}
                    aria-label={`Buka semula: ${task.title}`}
                    onPress={() =>
                      void run(
                        () => unwrap(reopenTaskAction(circle.id, task.id)),
                        "Tugasan dibuka semula."
                      )
                    }
                  >
                    Buka semula
                  </TableActionButton>
                ) : (
                  <TableActionButton
                    isDisabled={isBusy}
                    aria-label={`Selesai: ${task.title}`}
                    onPress={() =>
                      void run(
                        () => unwrap(completeTaskAction(circle.id, task.id)),
                        "Tugasan selesai."
                      )
                    }
                  >
                    Selesai
                  </TableActionButton>
                )}
                {task.completedAt ? null : (
                  <TableActionButton
                    isDisabled={isBusy}
                    onPress={() => setDialog({ kind: "edit", task })}
                  >
                    Sunting
                  </TableActionButton>
                )}
                {task.createdBy === userId || canManagePersons(circle.role) ? (
                  <TableActionButton
                    tone="danger"
                    isDisabled={isBusy}
                    onPress={() => setDialog({ kind: "remove", task })}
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
        data={tasks}
        getRowId={(task) => task.id}
        pageSize={10}
        searchable
        searchPlaceholder="Cari tugasan..."
        filter={STATUS_FILTER}
        onAdd={
          isHelper && persons.length
            ? () => setDialog({ kind: "add" })
            : undefined
        }
        addLabel="Tambah tugasan"
        showColumnToggle={false}
        emptyIcon={<ListChecksIcon />}
        emptyTitle="Belum ada tugasan"
        emptyDescription={
          persons.length
            ? "Tugasan yang selesai kekal di sini selama 30 hari."
            : "Tambah orang yang dijaga dahulu, kemudian tugasan untuk mereka."
        }
      />
      {dialog?.kind === "add" || editing ? (
        <FormDialog
          title={editing ? "Sunting tugasan" : "Tambah tugasan"}
          description="Semua ahli circle boleh melihatnya."
          submitLabel={editing ? "Simpan" : "Tambah"}
          errorTitle={editing ? "Tidak disimpan" : "Tidak ditambah"}
          onClose={close}
          onSubmit={async (form) => {
            const input = readTaskFields(form)
            await unwrap(
              editing
                ? editTaskAction(
                    circle.id,
                    editing.id,
                    input,
                    editing.assigneeId
                  )
                : addTaskAction(circle.id, input)
            )
            close()
            router.refresh()
          }}
        >
          <TaskFields
            task={editing}
            persons={persons}
            members={members}
            userId={userId}
          />
        </FormDialog>
      ) : null}
      <ConfirmDialog
        isOpen={removing !== undefined}
        onOpenChange={close}
        title="Buang tugasan?"
        description={`"${removing?.title}" dibuang untuk semua ahli dan tidak boleh dipulihkan.`}
        confirmLabel="Buang"
        variant="destructive"
        onConfirm={() => {
          if (removing) {
            void run(
              () => unwrap(removeTaskAction(circle.id, removing.id)),
              "Tugasan dibuang."
            )
          }
        }}
      />
    </>
  )
}

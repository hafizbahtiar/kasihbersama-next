"use client"

import { useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import {
  CheckIcon,
  ListChecksIcon,
  PencilIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react"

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
import {
  StatusChip,
  type StatusTone,
} from "@/shared/components/feedback/status-chip"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"
import { formatTime } from "@/shared/lib/days"
import { formatDay } from "@/shared/lib/format-date"

import {
  addTaskAction,
  completeTaskAction,
  editTaskAction,
  removeTaskAction,
  reopenTaskAction,
  takeTaskAction,
} from "../actions/task-actions"
import { describeRepeat } from "../lib/repeat"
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
const whenOf = (task: ListedTask) =>
  [
    task.dueOn && formatDay(task.dueOn),
    task.dueAt && formatTime(task.dueAt),
    describeRepeat(task),
  ]
    .filter(Boolean)
    .join(", ")
const forWhom = (task: ListedTask) => task.personName ?? "seluruh keluarga"

type Dialog = { kind: "add" } | { kind: "edit" | "remove"; task: ListedTask }

export function TasksTable({
  circle,
  tasks,
  persons,
  members,
  userId,
  summary,
}: {
  circle: Circle
  tasks: ListedTask[]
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
  const editing = dialog?.kind === "edit" ? dialog.task : undefined
  const removing = dialog?.kind === "remove" ? dialog.task : undefined

  // Few columns, so taking a task needs no scrolling on a phone.
  const columns = helper.columns([
    helper.accessor(
      (task) => `${task.title} ${forWhom(task)} ${whenOf(task)}`,
      {
        id: "title",
        header: "Tugasan",
        cell: ({ row: { original: task } }) => (
          <div className="max-w-80 min-w-36 whitespace-normal">
            <p className="wrap-break-word">{task.title}</p>
            {/* The date moves to its own line when the name needs the room. */}
            <p className="flex flex-wrap gap-x-2 text-muted-foreground">
              <span title={forWhom(task)} className="line-clamp-1 break-all">
                Untuk {forWhom(task)}
              </span>
              {task.dueOn ? <span>{whenOf(task)}</span> : null}
            </p>
          </div>
        ),
      }
    ),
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
            <CellText>{getValue()}</CellText>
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
              <TableActions
                about={task.title}
                actions={[
                  task.completedAt
                    ? {
                        label: "Buka semula",
                        icon: RotateCcwIcon,
                        isDisabled: isBusy,
                        onPress: () =>
                          void run(
                            () => unwrap(reopenTaskAction(circle.id, task.id)),
                            "Tugasan dibuka semula."
                          ),
                      }
                    : {
                        label: "Selesai",
                        icon: CheckIcon,
                        isDisabled: isBusy,
                        onPress: () =>
                          void run(
                            () =>
                              unwrap(
                                completeTaskAction(
                                  circle.id,
                                  task.id,
                                  task.dueOn
                                )
                              ),
                            (next) =>
                              next
                                ? `Selesai. Seterusnya: ${formatDay(next)}.`
                                : "Tugasan selesai."
                          ),
                      },
                  !task.completedAt && {
                    label: "Sunting",
                    icon: PencilIcon,
                    isDisabled: isBusy,
                    onPress: () => setDialog({ kind: "edit", task }),
                  },
                  (task.createdBy === userId ||
                    canManagePersons(circle.role)) && {
                    label: "Buang",
                    icon: Trash2Icon,
                    tone: "danger",
                    isDisabled: isBusy,
                    onPress: () => setDialog({ kind: "remove", task }),
                  },
                ]}
              />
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
        detailTitle={(task) => task.title}
        pageSize={10}
        toolbarStart={summary}
        paginate={!summary}
        searchable={!summary}
        searchPlaceholder="Cari tugasan..."
        filter={summary ? undefined : STATUS_FILTER}
        onAdd={
          isHelper && !summary ? () => setDialog({ kind: "add" }) : undefined
        }
        addLabel="Tambah tugasan"
        showColumnToggle={false}
        emptyIcon={<ListChecksIcon />}
        emptyTitle={
          summary ? "Tiada yang perlu perhatian" : "Belum ada tugasan"
        }
        emptyDescription={
          summary
            ? "Tugasan yang lewat, untuk hari ini atau belum ada orang muncul di sini."
            : "Apa-apa yang keluarga perlu buat, sekali atau berulang, untuk seorang atau untuk semua. Yang selesai kekal di sini selama 30 hari."
        }
      />
      <DialogPresence>
        {dialog?.kind === "add" || editing ? (
          <FormDialog
            title={editing ? "Sunting tugasan" : "Tambah tugasan"}
            description="Semua ahli circle boleh melihatnya."
            submitLabel={editing ? "Simpan" : "Tambah"}
            errorTitle={editing ? "Tidak disimpan" : "Tidak ditambah"}
            sheet={{ id: "task", width: 460, min: 380, max: 720 }}
            onClose={close}
            onSubmit={async (form) => {
              const input = readTaskFields(form)
              await unwrap(
                editing
                  ? editTaskAction(circle.id, editing.id, input, {
                      assigneeId: editing.assigneeId,
                      dueOn: editing.dueOn,
                    })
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
      </DialogPresence>
      <ConfirmDialog
        isOpen={removing !== undefined}
        onOpenChange={close}
        title="Buang tugasan?"
        description={`"${removing?.title}"${removing?.repeat ? " dan semua ulangannya" : ""} dibuang untuk semua ahli dan tidak boleh dipulihkan.`}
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

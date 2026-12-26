"use client"

import { useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import {
  BanknoteIcon,
  CheckIcon,
  ListChecksIcon,
  PencilIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import {
  canDoTasks,
  canManagePersons,
} from "@/features/circles/lib/permissions"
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
import {
  StatusChip,
  type StatusTone,
} from "@/shared/components/feedback/status-chip"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"
import { formatTime } from "@/shared/lib/days"
import { formatDay } from "@/shared/lib/format-date"
import { formatSen } from "@/shared/lib/format-money"

import {
  completePersonalTaskAction,
  removePersonalTaskAction,
  reopenPersonalTaskAction,
} from "../actions/personal-task-actions"
import {
  completeTaskAction,
  removeTaskAction,
  reopenTaskAction,
  takeTaskAction,
} from "../actions/task-actions"
import { describeRepeat } from "../lib/repeat"
import type { MyTask } from "../lib/my-tasks"
import type {
  Business,
  PaymentInput,
  TaskPlace,
  TaskStatus,
} from "../types/task"
import { PaymentForm } from "./payment-form"
import { TaskForm } from "./task-form"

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
const MINE_FILTER = {
  ...STATUS_FILTER,
  options: [
    { value: "late", label: STATUS.late.label },
    { value: "assigned", label: "Belum selesai" },
    { value: "done", label: STATUS.done.label },
  ],
}

const helper = createDataTableColumnHelper<MyTask>()
const whenOf = (task: MyTask) =>
  [
    task.dueOn && formatDay(task.dueOn),
    task.dueAt && formatTime(task.dueAt),
    describeRepeat(task),
    task.amountSen && formatSen(task.amountSen),
  ]
    .filter(Boolean)
    .join(", ")

/** The same three things, wherever the task is kept. */
const complete = ({ circle, id, dueOn }: MyTask, payment?: PaymentInput) =>
  unwrap(
    circle
      ? completeTaskAction(circle.id, id, dueOn, payment)
      : completePersonalTaskAction(id, dueOn, payment)
  )
const reopen = ({ circle, id }: MyTask) =>
  unwrap(
    circle ? reopenTaskAction(circle.id, id) : reopenPersonalTaskAction(id)
  )
const remove = ({ circle, id }: MyTask) =>
  unwrap(
    circle ? removeTaskAction(circle.id, id) : removePersonalTaskAction(id)
  )

const EMPTY = {
  circle: {
    title: "Belum ada tugasan",
    description:
      "Apa-apa yang keluarga perlu buat, sekali atau berulang, untuk seorang atau untuk semua. Yang selesai kekal di sini selama 30 hari.",
  },
  mine: {
    title: "Tiada tugasan untuk anda",
    description:
      "Tugasan yang anda ambil dalam mana-mana circle, dan yang hanya anda boleh lihat, muncul di sini.",
  },
  free: {
    title: "Semua tugasan sudah ada orang",
    description: "Tugasan yang belum diambil sesiapa muncul di sini.",
  },
  summary: {
    title: "Tiada yang perlu perhatian",
    description:
      "Tugasan yang lewat, untuk hari ini atau belum ada orang muncul di sini.",
  },
}

type Dialog =
  { kind: "add" } | { kind: "edit" | "remove" | "pay"; task: MyTask }

export function TasksTable({
  view = "circle",
  tasks,
  places,
  businesses = [],
  userId,
  summary,
}: {
  /** One circle's, or across them: the reader's own, or those nobody has. */
  view?: "circle" | "mine" | "free"
  tasks: MyTask[]
  /** Every circle the tasks are from. */
  places: TaskPlace[]
  /** The reader's own, where their own tasks are. */
  businesses?: Business[]
  userId: string
  /** A heading. Set where only some records are shown, without the controls. */
  summary?: ReactNode
}) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [dialog, setDialog] = useState<Dialog>()
  const isHelper = ({ circle }: MyTask) => !circle || canDoTasks(circle.role)
  const canAdd = places.some(({ circle }) => canDoTasks(circle.role))
  const empty = EMPTY[summary ? "summary" : view]
  const close = () => setDialog(undefined)
  const forWhom = (task: MyTask) =>
    task.circle
      ? (task.personName ?? "seluruh keluarga")
      : (businesses.find(({ id }) => id === task.businessId)?.name ??
        "saya sahaja")
  const editing = dialog?.kind === "edit" ? dialog.task : undefined
  const paying = dialog?.kind === "pay" ? dialog.task : undefined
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
    ...(view === "mine"
      ? []
      : [
          helper.accessor(
            (task) =>
              (task.completedAt ? task.completedByName : task.assigneeName) ??
              "Tiada",
            {
              id: "who",
              header: "Siapa",
              cell: ({ row: { original: task }, getValue }) =>
                isHelper(task) &&
                task.circle &&
                !task.completedAt &&
                !task.assigneeId ? (
                  <TableActionButton
                    isDisabled={isBusy}
                    aria-label={`Saya buat: ${task.title}`}
                    onPress={() =>
                      void run(
                        () => unwrap(takeTaskAction(task.circle!.id, task.id)),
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
        ]),
    ...(view === "circle"
      ? []
      : [
          helper.accessor(({ circle }) => circle?.name ?? "Saya sahaja", {
            id: "circle",
            header: "Circle",
            cell: ({ getValue }) => <CellText>{getValue()}</CellText>,
          }),
        ]),
    helper.accessor("status", {
      header: "Status",
      filterFn: "equalsString",
      cell: ({
        row: {
          original: { status },
        },
      }) => (
        <StatusChip
          {...STATUS[status]}
          // Everything there is theirs, so whose it is says nothing.
          {...(view === "mine" && status === "assigned"
            ? { label: "Belum selesai" }
            : {})}
        />
      ),
    }),
    ...(canAdd || view === "mine"
      ? [
          helper.display({
            id: "action",
            header: () => <span className="flex justify-end">Tindakan</span>,
            enableSorting: false,
            cell: ({ row: { original: task } }) =>
              isHelper(task) ? (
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
                              () => reopen(task),
                              "Tugasan dibuka semula."
                            ),
                        }
                      : task.isBill
                        ? {
                            label: "Sudah bayar",
                            icon: BanknoteIcon,
                            isDisabled: isBusy,
                            onPress: () => setDialog({ kind: "pay", task }),
                          }
                        : {
                            label: "Selesai",
                            icon: CheckIcon,
                            isDisabled: isBusy,
                            onPress: () =>
                              void run(
                                () => complete(task),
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
                    (!task.circle ||
                      task.createdBy === userId ||
                      canManagePersons(task.circle.role)) && {
                      label: "Buang",
                      icon: Trash2Icon,
                      tone: "danger",
                      isDisabled: isBusy,
                      onPress: () => setDialog({ kind: "remove", task }),
                    },
                  ]}
                />
              ) : null,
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
        opensFromAddress={view !== "circle"}
        pageSize={10}
        toolbarStart={summary}
        paginate={!summary}
        searchable={!summary}
        searchPlaceholder="Cari tugasan..."
        filter={
          summary || view === "free"
            ? undefined
            : view === "mine"
              ? MINE_FILTER
              : STATUS_FILTER
        }
        onAdd={
          (canAdd || view === "mine") && view !== "free" && !summary
            ? () => setDialog({ kind: "add" })
            : undefined
        }
        addLabel="Tambah tugasan"
        showColumnToggle={false}
        emptyIcon={<ListChecksIcon />}
        emptyTitle={empty.title}
        emptyDescription={empty.description}
      />
      <DialogPresence>
        {dialog?.kind === "add" || editing ? (
          <TaskForm
            editing={editing}
            places={places}
            businesses={businesses}
            canBeOwn={view === "mine"}
            userId={userId}
            onClose={close}
            onSaved={() => {
              close()
              router.refresh()
            }}
          />
        ) : null}
      </DialogPresence>
      <DialogPresence>
        {paying ? (
          <PaymentForm
            bill={paying}
            description="Rekod sahaja. Bayar melalui bank anda seperti biasa."
            onClose={close}
            onSave={async (payment) => {
              const next = await complete(paying, payment)
              close()
              toast.success(
                next
                  ? `Bayaran direkod. Seterusnya: ${formatDay(next)}.`
                  : "Bayaran direkod."
              )
              router.refresh()
            }}
          />
        ) : null}
      </DialogPresence>
      <ConfirmDialog
        isOpen={removing !== undefined}
        onOpenChange={close}
        title="Buang tugasan?"
        description={`"${removing?.title}"${removing?.repeat ? " dan semua ulangannya" : ""} dibuang ${removing?.circle ? "untuk semua ahli " : ""}dan tidak boleh dipulihkan.${removing?.paidOn ? " Rekod bayarannya juga hilang." : ""}`}
        confirmLabel="Buang"
        variant="destructive"
        onConfirm={() => {
          if (removing) {
            void run(() => remove(removing), "Tugasan dibuang.")
          }
        }}
      />
    </>
  )
}

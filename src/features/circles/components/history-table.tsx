"use client"

import { CellText } from "@/shared/components/data-table/cell-text"
import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import { formatDateTime } from "@/shared/lib/format-date"

import { ROLE_LABELS } from "../lib/labels"
import type { CircleAction, CircleEvent, CircleRole } from "../types/circle"

const label = (role: CircleRole | null) => (role ? ROLE_LABELS[role] : "")

const SENTENCES: Record<CircleAction, (event: CircleEvent) => string> = {
  created: ({ subject }) => `Mencipta circle ${subject}`,
  renamed: ({ subject }) => `Menukar nama circle kepada ${subject}`,
  deleted: () => "Memadam circle",
  invited: ({ subject, toRole }) =>
    `Menjemput ${subject} sebagai ${label(toRole)}`,
  invitation_revoked: ({ subject }) => `Menarik balik jemputan ${subject}`,
  invitation_declined: () => "Menolak jemputan",
  joined: ({ toRole }) => `Menyertai sebagai ${label(toRole)}`,
  role_changed: ({ subject, fromRole, toRole }) =>
    `Menukar peranan ${subject} daripada ${label(fromRole)} kepada ${label(toRole)}`,
  removed: ({ subject }) => `Membuang ${subject}`,
  left: () => "Keluar daripada circle",
  ownership_transferred: ({ subject }) =>
    `Menyerahkan circle kepada ${subject}`,
  person_added: ({ subject }) => `Menambah profil ${subject}`,
  person_updated: ({ subject }) => `Mengemas kini profil ${subject}`,
  person_removed: ({ subject }) => `Membuang profil ${subject}`,
  task_added: ({ subject }) => `Menambah tugasan ${subject}`,
  task_updated: ({ subject }) => `Mengemas kini tugasan ${subject}`,
  task_taken: ({ subject }) => `Mengambil tugasan ${subject}`,
  task_completed: ({ subject }) => `Menyelesaikan tugasan ${subject}`,
  task_reopened: ({ subject }) => `Membuka semula tugasan ${subject}`,
  task_removed: ({ subject }) => `Membuang tugasan ${subject}`,
  shift_added: ({ subject }) => `Menambah giliran ${subject}`,
  shift_updated: ({ subject }) => `Mengemas kini giliran ${subject}`,
  shift_taken: ({ subject }) => `Mengambil giliran ${subject}`,
  shift_removed: ({ subject }) => `Membuang giliran ${subject}`,
  event_added: ({ subject }) => `Menambah acara ${subject}`,
  event_updated: ({ subject }) => `Mengemas kini acara ${subject}`,
  event_removed: ({ subject }) => `Membuang acara ${subject}`,
}

const helper = createDataTableColumnHelper<CircleEvent>()
const columns = helper.columns([
  helper.accessor((event) => SENTENCES[event.action](event), {
    id: "change",
    header: "Perubahan",
    cell: ({ getValue }) => (
      <p className="max-w-lg min-w-48 whitespace-normal">{getValue()}</p>
    ),
  }),
  helper.accessor((event) => event.actorName ?? "Akaun yang sudah dipadam", {
    id: "actor",
    header: "Oleh",
    cell: ({ getValue }) => <CellText>{getValue()}</CellText>,
  }),
  helper.accessor((event) => formatDateTime(event.createdAt), {
    id: "createdAt",
    header: "Masa",
    enableSorting: false,
  }),
])

export function HistoryTable({ events }: { events: CircleEvent[] }) {
  return (
    <DataTable
      columns={columns}
      data={events}
      getRowId={(event) => event.id}
      detailTitle={(event) => formatDateTime(event.createdAt)}
      pageSize={10}
      searchable
      searchPlaceholder="Cari sejarah..."
    />
  )
}

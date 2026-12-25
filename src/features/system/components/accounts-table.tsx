"use client"

import { useState } from "react"
import { BanIcon, UndoIcon, UsersIcon } from "lucide-react"

import { CellText } from "@/shared/components/data-table/cell-text"
import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import { TableActions } from "@/shared/components/data-table/table-actions"
import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import { StatusChip } from "@/shared/components/feedback/status-chip"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"
import { formatDate } from "@/shared/lib/format-date"

import { setSuspendedAction } from "../actions/account-actions"
import type { AccountRow } from "../types/account"

const helper = createDataTableColumnHelper<AccountRow>()

const STATUSES = {
  active: { label: "Aktif", tone: "positive" },
  unverified: { label: "E-mel belum disahkan", tone: "attention" },
  suspended: { label: "Digantung", tone: "critical" },
} as const

const FILTER = {
  columnId: "status",
  label: "Status",
  options: Object.entries(STATUSES).map(([value, { label }]) => ({
    value,
    label,
  })),
}

export function AccountsTable({ rows }: { rows: AccountRow[] }) {
  const { run, isBusy } = useQuickAction()
  const [suspending, setSuspending] = useState<AccountRow>()

  const columns = helper.columns([
    helper.accessor("displayName", {
      header: "Nama",
      cell: ({ getValue }) => <CellText>{getValue()}</CellText>,
    }),
    helper.accessor("email", {
      header: "E-mel",
      cell: ({ getValue }) => <CellText>{getValue()}</CellText>,
    }),
    helper.accessor("status", {
      header: "Status",
      filterFn: "equalsString",
      cell: ({ getValue }) => <StatusChip {...STATUSES[getValue()]} />,
    }),
    helper.accessor(
      ({ isSuperAdmin }) => (isSuperAdmin ? "Super admin" : "Pengguna"),
      { id: "role", header: "Peranan" }
    ),
    helper.accessor("createdAt", {
      header: "Mendaftar",
      cell: ({ getValue }) => formatDate(getValue()),
    }),
    helper.display({
      id: "action",
      header: () => <span className="flex justify-end">Tindakan</span>,
      enableSorting: false,
      cell: ({ row: { original: account } }) => (
        <TableActions
          about={account.displayName}
          actions={[
            !account.isSuperAdmin &&
              account.status !== "suspended" && {
                label: "Gantung",
                icon: BanIcon,
                tone: "danger",
                isDisabled: isBusy,
                onPress: () => setSuspending(account),
              },
            account.status === "suspended" && {
              label: "Pulihkan",
              icon: UndoIcon,
              isDisabled: isBusy,
              onPress: () =>
                void run(
                  () => unwrap(setSuspendedAction(account.id, false)),
                  `${account.displayName} boleh log masuk semula.`
                ),
            },
          ]}
        />
      ),
    }),
  ])

  return (
    <>
      <DataTable
        columns={columns}
        data={rows}
        getRowId={(row) => row.id}
        detailTitle={(row) => row.displayName}
        pageSize={10}
        searchable
        searchPlaceholder="Cari nama atau e-mel..."
        filter={FILTER}
        showColumnToggle={false}
        emptyIcon={<UsersIcon />}
        emptyTitle="Belum ada pengguna"
        emptyDescription="Sesiapa yang mendaftar muncul di sini."
      />
      <ConfirmDialog
        isOpen={Boolean(suspending)}
        onOpenChange={() => setSuspending(undefined)}
        title={`Gantung ${suspending?.displayName}?`}
        description="Orang ini dilog keluar serta-merta di semua peranti dan tidak boleh log masuk. Datanya tidak dipadam, dan ahli circlenya masih boleh menggunakan circle itu. Kami memberitahunya melalui e-mel."
        confirmLabel="Gantung"
        variant="destructive"
        onConfirm={() => {
          const { id, displayName } = suspending!
          void run(
            () => unwrap(setSuspendedAction(id, true)),
            `${displayName} digantung.`
          )
        }}
      />
    </>
  )
}

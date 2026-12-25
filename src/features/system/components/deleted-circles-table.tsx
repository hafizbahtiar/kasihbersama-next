"use client"

import { useState } from "react"
import { ArchiveXIcon, Trash2Icon } from "lucide-react"

import { CellText } from "@/shared/components/data-table/cell-text"
import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import { TableActions } from "@/shared/components/data-table/table-actions"
import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"
import { formatDate } from "@/shared/lib/format-date"

import { eraseCircleAction } from "../actions/account-actions"
import type { DeletedCircle } from "../types/account"

const helper = createDataTableColumnHelper<DeletedCircle>()

export function DeletedCirclesTable({ rows }: { rows: DeletedCircle[] }) {
  const { run, isBusy } = useQuickAction()
  const [erasing, setErasing] = useState<DeletedCircle>()

  const columns = helper.columns([
    helper.accessor("name", {
      header: "Circle",
      cell: ({ getValue }) => <CellText>{getValue()}</CellText>,
    }),
    helper.accessor(({ ownerName }) => ownerName ?? "-", {
      id: "owner",
      header: "Pemilik",
      cell: ({ getValue }) => <CellText>{getValue()}</CellText>,
    }),
    helper.accessor(({ ownerEmail }) => ownerEmail ?? "-", {
      id: "email",
      header: "E-mel pemilik",
      cell: ({ getValue }) => <CellText>{getValue()}</CellText>,
    }),
    helper.accessor("deletedAt", {
      header: "Dipadam",
      cell: ({ getValue }) => formatDate(getValue()),
    }),
    helper.display({
      id: "action",
      header: () => <span className="flex justify-end">Tindakan</span>,
      enableSorting: false,
      cell: ({ row: { original: circle } }) => (
        <TableActions
          about={circle.name}
          actions={[
            {
              label: "Padam terus",
              icon: Trash2Icon,
              tone: "danger",
              isDisabled: isBusy,
              onPress: () => setErasing(circle),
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
        detailTitle={(row) => row.name}
        pageSize={10}
        searchable
        searchPlaceholder="Cari circle atau pemilik..."
        showColumnToggle={false}
        emptyIcon={<ArchiveXIcon />}
        emptyTitle="Tiada circle yang dipadam"
        emptyDescription="Circle yang dipadam pemiliknya menunggu di sini sehingga dipadam terus."
      />
      <ConfirmDialog
        isOpen={Boolean(erasing)}
        onOpenChange={() => setErasing(undefined)}
        title={`Padam terus ${erasing?.name}?`}
        description="Semua tugasan, acara, belanja, gambar resit, profil keluarga dan sejarahnya dipadam. Ini tidak boleh dibatalkan. Pastikan pemiliknya sendiri yang memintanya."
        confirmLabel="Padam terus"
        variant="destructive"
        onConfirm={() => {
          const { id, name } = erasing!
          void run(
            () => unwrap(eraseCircleAction(id)),
            `${name} sudah dipadam terus.`
          )
        }}
      />
    </>
  )
}

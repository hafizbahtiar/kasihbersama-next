"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ArchiveXIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import { CellText } from "@/shared/components/data-table/cell-text"
import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import { TableActions } from "@/shared/components/data-table/table-actions"
import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { TextField } from "@/shared/components/form/text-field"
import { unwrap } from "@/shared/lib/action-result"
import { formatDate } from "@/shared/lib/format-date"

import { eraseCircleAction } from "../actions/account-actions"
import type { DeletedCircle } from "../types/account"

const helper = createDataTableColumnHelper<DeletedCircle>()

export function DeletedCirclesTable({ rows }: { rows: DeletedCircle[] }) {
  const router = useRouter()
  const [erasing, setErasing] = useState<DeletedCircle>()
  const close = () => setErasing(undefined)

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
        emptyDescription="Circle yang dipadam pemiliknya kini terus hilang, jadi tiada yang menunggu di sini."
      />
      <DialogPresence>
        {erasing ? (
          <FormDialog
            title={`Padam terus ${erasing.name}?`}
            description="Semua tugasan, acara, belanja, gambar resit, profil keluarga dan sejarahnya dipadam. Ini tidak boleh dibatalkan. Pastikan pemiliknya sendiri yang memintanya."
            submitLabel="Padam terus"
            errorTitle="Belum selesai dipadam"
            onClose={close}
            onSubmit={async (form) => {
              const { id, name } = erasing
              await unwrap(eraseCircleAction(id, String(form.get("name"))))
              close()
              toast.success(`${name} sudah dipadam terus.`)
              router.refresh()
            }}
          >
            <TextField
              label={`Taip "${erasing.name}" untuk mengesahkan`}
              name="name"
              required
            />
          </FormDialog>
        ) : null}
      </DialogPresence>
    </>
  )
}

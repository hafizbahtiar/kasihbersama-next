"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { UsersRoundIcon } from "lucide-react"

import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { CellText } from "@/shared/components/data-table/cell-text"
import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import { TableActions } from "@/shared/components/data-table/table-actions"
import { LinkButton } from "@/shared/components/ui/button"
import { unwrap } from "@/shared/lib/action-result"

import { createCircleAction } from "../actions/circle-actions"
import { ROLE_LABELS } from "../lib/labels"
import type { CircleSummary } from "../types/circle"
import { CircleNameField } from "./circle-name-field"
import { FormDialog } from "@/shared/components/dialog/form-dialog"

const helper = createDataTableColumnHelper<CircleSummary>()
const columns = helper.columns([
  helper.accessor("name", {
    header: "Nama",
    cell: ({ getValue }) => <CellText>{getValue()}</CellText>,
  }),
  helper.accessor((circle) => ROLE_LABELS[circle.role], {
    id: "role",
    header: "Peranan anda",
  }),
  helper.accessor("memberCount", { header: "Ahli" }),
  helper.display({
    id: "action",
    header: () => <span className="flex justify-end">Tindakan</span>,
    enableSorting: false,
    cell: ({ row }) => (
      <TableActions>
        <LinkButton
          href={`/circles/${row.original.id}`}
          variant="outline"
          size="sm"
          aria-label={`Buka ${row.original.name}`}
        >
          Buka
        </LinkButton>
      </TableActions>
    ),
  }),
])

export function CircleList({ circles }: { circles: CircleSummary[] }) {
  const router = useRouter()
  const [isCreating, setIsCreating] = useState(false)

  return (
    <section>
      <DataTable
        columns={columns}
        data={circles}
        getRowId={(circle) => circle.id}
        toolbarStart={
          <h2 className="text-lg font-semibold">Circle keluarga</h2>
        }
        onAdd={() => setIsCreating(true)}
        addLabel="Cipta circle"
        showColumnToggle={false}
        emptyIcon={<UsersRoundIcon />}
        emptyTitle="Belum ada circle"
        emptyDescription="Cipta satu untuk keluarga anda, atau minta ahli keluarga menjemput e-mel anda."
      />
      <DialogPresence>
        {isCreating ? (
          <FormDialog
            title="Cipta circle"
            description="Ruang tertutup untuk satu keluarga. Anda menjadi pemiliknya."
            submitLabel="Cipta"
            errorTitle="Circle tidak dicipta"
            onClose={() => setIsCreating(false)}
            onSubmit={async (form) => {
              const id = await unwrap(
                createCircleAction(String(form.get("name")))
              )
              router.push(`/circles/${id}`)
              // The sidebar lists the circles too.
              router.refresh()
            }}
          >
            <CircleNameField />
          </FormDialog>
        ) : null}
      </DialogPresence>
    </section>
  )
}

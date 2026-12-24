"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ListTreeIcon } from "lucide-react"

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
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { ChoiceField } from "@/shared/components/form/choice-field"
import { TextField } from "@/shared/components/form/text-field"
import { LinkButton } from "@/shared/components/ui/button"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"

import {
  addCatalogAction,
  renameCatalogAction,
  setCatalogActiveAction,
} from "../actions/system-actions"
import type { CatalogLevel, CatalogRow } from "../types/system"
import { ACTIVE_FILTER, ActiveChip, activeStatus } from "./active-chip"

const TEXTS = {
  brand: { one: "jenama", title: "Jenama", inside: "Model", maxLength: 40 },
  model: { one: "model", title: "Model", inside: "Varian", maxLength: 60 },
  variant: { one: "varian", title: "Varian", inside: "", maxLength: 60 },
}
const TYPES = [
  { value: "car", label: "Kereta dan lain-lain" },
  { value: "motorcycle", label: "Motosikal" },
]

const helper = createDataTableColumnHelper<CatalogRow>()

/** Brands, or with `parentId` what is inside one brand or model. */
export function CatalogTable({
  level,
  rows,
  parentId,
  path,
}: {
  level: CatalogLevel
  rows: CatalogRow[]
  parentId?: string
  /** This page's own address: what is inside a row is one step further. */
  path: string
}) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [dialog, setDialog] = useState<"add" | CatalogRow>()
  const close = () => setDialog(undefined)
  const editing = dialog === "add" ? undefined : dialog
  const { one, title, inside, maxLength } = TEXTS[level]

  const columns = helper.columns([
    helper.accessor("name", {
      header: title,
      cell: ({ getValue }) => <CellText>{getValue()}</CellText>,
    }),
    ...(level === "brand"
      ? [
          helper.accessor(
            ({ type }) => TYPES.find(({ value }) => value === type)?.label,
            { id: "type", header: "Jenis" }
          ),
        ]
      : []),
    ...(level === "variant"
      ? []
      : [helper.accessor("children", { header: inside })]),
    helper.accessor(activeStatus, {
      id: "status",
      header: "Status",
      filterFn: "equalsString",
      cell: ({ getValue }) => <ActiveChip status={getValue()} />,
    }),
    helper.display({
      id: "action",
      header: () => <span className="flex justify-end">Tindakan</span>,
      enableSorting: false,
      cell: ({ row: { original: row } }) => (
        <TableActions>
          {level === "variant" ? null : (
            <LinkButton
              href={`${path}/${row.id}`}
              variant="outline"
              size="sm"
              className="px-2"
              aria-label={`${inside} ${row.name}`}
            >
              {inside}
            </LinkButton>
          )}
          <TableActionButton isDisabled={isBusy} onPress={() => setDialog(row)}>
            Sunting
          </TableActionButton>
          <TableActionButton
            isDisabled={isBusy}
            onPress={() =>
              void run(
                () =>
                  unwrap(setCatalogActiveAction(level, row.id, !row.isActive)),
                row.isActive
                  ? `${row.name} dinyahaktifkan.`
                  : `${row.name} diaktifkan.`
              )
            }
          >
            {row.isActive ? "Nyahaktif" : "Aktifkan"}
          </TableActionButton>
        </TableActions>
      ),
    }),
  ])

  return (
    <>
      <DataTable
        columns={columns}
        data={rows}
        getRowId={(row) => row.id}
        pageSize={10}
        searchable
        searchPlaceholder={`Cari ${one}...`}
        filter={ACTIVE_FILTER}
        onAdd={() => setDialog("add")}
        addLabel={`Tambah ${one}`}
        showColumnToggle={false}
        emptyIcon={<ListTreeIcon />}
        emptyTitle={`Belum ada ${one}`}
        emptyDescription={`Orang masih boleh menaip ${one} sendiri dalam borang kenderaan.`}
      />
      <DialogPresence>
        {dialog ? (
          <FormDialog
            title={editing ? `Sunting ${one}` : `Tambah ${one}`}
            description={
              editing
                ? "Nama baharu juga dipaparkan pada kenderaan yang sudah memilihnya."
                : "Muncul dalam borang kenderaan semua orang."
            }
            submitLabel={editing ? "Simpan" : "Tambah"}
            errorTitle={editing ? "Tidak disimpan" : "Tidak ditambah"}
            onClose={close}
            onSubmit={async (form) => {
              const name = String(form.get("name"))
              await unwrap(
                editing
                  ? renameCatalogAction(level, editing.id, name)
                  : addCatalogAction(
                      level,
                      parentId ?? String(form.get("type")),
                      name
                    )
              )
              close()
              router.refresh()
            }}
          >
            <TextField
              label="Nama"
              name="name"
              defaultValue={editing?.name}
              maxLength={maxLength}
              autoFocus
              required
            />
            {level === "brand" && !editing ? (
              <ChoiceField
                label="Jenis"
                name="type"
                defaultValue="car"
                options={TYPES}
              />
            ) : null}
          </FormDialog>
        ) : null}
      </DialogPresence>
    </>
  )
}

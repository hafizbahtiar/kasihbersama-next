"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { MapPinIcon, PencilIcon, PowerIcon, PowerOffIcon } from "lucide-react"

import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { CellText } from "@/shared/components/data-table/cell-text"
import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import { TableActions } from "@/shared/components/data-table/table-actions"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { ChoiceField } from "@/shared/components/form/choice-field"
import { TextField } from "@/shared/components/form/text-field"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"

import {
  addPostcodeAction,
  editPostcodeAction,
  setPostcodeActiveAction,
} from "../actions/system-actions"
import { STATES } from "../lib/address"
import type { PostcodeRow } from "../types/system"
import { ACTIVE_FILTER, ActiveChip, activeStatus } from "./active-chip"

const helper = createDataTableColumnHelper<PostcodeRow>()

export function PostcodesTable({ rows }: { rows: PostcodeRow[] }) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [dialog, setDialog] = useState<"add" | PostcodeRow>()
  const close = () => setDialog(undefined)
  const editing = dialog === "add" ? undefined : dialog

  const columns = helper.columns([
    helper.accessor("postcode", { header: "Poskod" }),
    helper.accessor("city", {
      header: "Bandar",
      cell: ({ getValue }) => <CellText>{getValue()}</CellText>,
    }),
    helper.accessor("state", { header: "Negeri" }),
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
        <TableActions
          about={row.postcode}
          actions={[
            {
              label: "Sunting",
              icon: PencilIcon,
              isDisabled: isBusy,
              onPress: () => setDialog(row),
            },
            {
              label: row.isActive ? "Nyahaktif" : "Aktifkan",
              icon: row.isActive ? PowerOffIcon : PowerIcon,
              isDisabled: isBusy,
              onPress: () =>
                void run(
                  () => unwrap(setPostcodeActiveAction(row.id, !row.isActive)),
                  row.isActive
                    ? `${row.postcode} dinyahaktifkan.`
                    : `${row.postcode} diaktifkan.`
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
        detailTitle={(row) => row.postcode}
        pageSize={10}
        searchable
        searchPlaceholder="Cari poskod atau bandar..."
        filter={ACTIVE_FILTER}
        onAdd={() => setDialog("add")}
        addLabel="Tambah poskod"
        showColumnToggle={false}
        emptyIcon={<MapPinIcon />}
        emptyTitle="Belum ada poskod"
        emptyDescription="Orang masih boleh menaip bandar dan memilih negeri sendiri."
      />
      <DialogPresence>
        {dialog ? (
          <FormDialog
            title={editing ? "Sunting poskod" : "Tambah poskod"}
            description="Mengisi bandar dan negeri dalam borang alamat. Alamat yang sudah disimpan tidak berubah."
            submitLabel={editing ? "Simpan" : "Tambah"}
            errorTitle={editing ? "Tidak disimpan" : "Tidak ditambah"}
            onClose={close}
            onSubmit={async (form) => {
              const place = {
                postcode: String(form.get("postcode")),
                city: String(form.get("city")),
                state: String(form.get("state")),
              }
              await unwrap(
                editing
                  ? editPostcodeAction(editing.id, place)
                  : addPostcodeAction(place)
              )
              close()
              router.refresh()
            }}
          >
            <TextField
              label="Poskod"
              name="postcode"
              defaultValue={editing?.postcode}
              inputMode="numeric"
              maxLength={5}
              autoFocus
              required
            />
            <TextField
              label="Bandar"
              name="city"
              defaultValue={editing?.city}
              maxLength={60}
              required
            />
            <ChoiceField
              label="Negeri"
              name="state"
              defaultValue={editing?.state ?? STATES[0]}
              options={STATES.map((state) => ({ value: state, label: state }))}
            />
          </FormDialog>
        ) : null}
      </DialogPresence>
    </>
  )
}

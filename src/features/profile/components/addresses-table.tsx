"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { MapPinIcon, PencilIcon, Trash2Icon } from "lucide-react"

import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { CellText } from "@/shared/components/data-table/cell-text"
import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import { TableActions } from "@/shared/components/data-table/table-actions"
import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"

import {
  addAddressAction,
  editAddressAction,
  removeAddressAction,
} from "../actions/address-actions"
import type { SavedAddress } from "../types/profile"
import { AddressFields, readAddressFields } from "./address-fields"

const helper = createDataTableColumnHelper<SavedAddress>()

type Dialog =
  { kind: "add" } | { kind: "edit" | "remove"; address: SavedAddress }

export function AddressesTable({ addresses }: { addresses: SavedAddress[] }) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [dialog, setDialog] = useState<Dialog>()
  const close = () => setDialog(undefined)
  const editing = dialog?.kind === "edit" ? dialog.address : undefined
  const removing = dialog?.kind === "remove" ? dialog.address : undefined

  const columns = helper.columns([
    helper.accessor("label", {
      header: "Nama",
      cell: ({ getValue }) => <CellText>{getValue()}</CellText>,
    }),
    helper.accessor(
      ({ line, postcode, city, state }) =>
        `${line}, ${postcode} ${city}, ${state}`,
      {
        id: "address",
        header: "Alamat",
        // All of it: a shortened address is of no use.
        cell: ({ getValue }) => (
          <p className="min-w-48 wrap-break-word whitespace-normal">
            {getValue()}
          </p>
        ),
      }
    ),
    helper.display({
      id: "action",
      header: () => <span className="flex justify-end">Tindakan</span>,
      enableSorting: false,
      cell: ({ row: { original: address } }) => (
        <TableActions
          about={address.label}
          actions={[
            {
              label: "Sunting",
              icon: PencilIcon,
              isDisabled: isBusy,
              onPress: () => setDialog({ kind: "edit", address }),
            },
            {
              label: "Padam",
              icon: Trash2Icon,
              tone: "danger",
              isDisabled: isBusy,
              onPress: () => setDialog({ kind: "remove", address }),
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
        data={addresses}
        getRowId={(address) => address.id}
        detailTitle={(address) => address.label}
        onAdd={() => setDialog({ kind: "add" })}
        addLabel="Tambah alamat"
        showColumnToggle={false}
        emptyIcon={<MapPinIcon />}
        emptyTitle="Belum ada alamat"
        emptyDescription="Simpan alamat rumah, rumah kedua, kampung atau pejabat."
      />
      <DialogPresence>
        {dialog?.kind === "add" || editing ? (
          <FormDialog
            title={editing ? "Sunting alamat" : "Tambah alamat"}
            description="Isi poskod, dan bandar serta negeri diisi secara automatik."
            submitLabel={editing ? "Simpan" : "Tambah"}
            errorTitle={editing ? "Tidak disimpan" : "Tidak ditambah"}
            onClose={close}
            onSubmit={async (form) => {
              const input = readAddressFields(form)
              await unwrap(
                editing
                  ? editAddressAction(editing.id, input)
                  : addAddressAction(input, crypto.randomUUID())
              )
              close()
              router.refresh()
            }}
          >
            <AddressFields address={editing} />
          </FormDialog>
        ) : null}
      </DialogPresence>
      <ConfirmDialog
        isOpen={removing !== undefined}
        onOpenChange={close}
        title={`Padam ${removing?.label}?`}
        description="Alamat ini dipadam terus dan tidak boleh dipulihkan."
        confirmLabel="Padam"
        variant="destructive"
        onConfirm={() => {
          if (removing) {
            void run(
              () => unwrap(removeAddressAction(removing.id)),
              `${removing.label} dipadam.`
            )
          }
        }}
      />
    </>
  )
}

"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ContactIcon, PencilIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import { CellText } from "@/shared/components/data-table/cell-text"
import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import { TableActions } from "@/shared/components/data-table/table-actions"
import {
  readStreetFields,
  StreetFields,
} from "@/features/profile/components/address-fields"
import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { NotesField } from "@/shared/components/form/notes-field"
import { PhoneField } from "@/shared/components/form/phone-field"
import { TextField } from "@/shared/components/form/text-field"
import {
  FieldDescription,
  FieldLegend,
  FieldSet,
} from "@/shared/components/ui/field"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"
import { formatDay } from "@/shared/lib/format-date"
import { formatPhone } from "@/shared/lib/format-phone"

import {
  addCustomerAction,
  editCustomerAction,
  removeCustomerAction,
} from "../actions/customer-actions"
import type { ListedCustomer } from "../types/customer"
import { CustomerDetails } from "./customer-details"

const helper = createDataTableColumnHelper<ListedCustomer>()

type Dialog =
  | { kind: "add" }
  | { kind: "open" | "edit" | "remove"; customer: ListedCustomer }

/** Who buys from one business of the reader's. */
export function CustomersTable({
  businessId,
  customers,
}: {
  businessId: string
  customers: ListedCustomer[]
}) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [dialog, setDialog] = useState<Dialog>()
  const close = () => setDialog(undefined)
  const opened = dialog?.kind === "open" ? dialog.customer : undefined
  const editing = dialog?.kind === "edit" ? dialog.customer : undefined
  const removing = dialog?.kind === "remove" ? dialog.customer : undefined

  const columns = helper.columns([
    helper.accessor("name", {
      header: "Nama",
      cell: ({ getValue }) => <CellText>{getValue()}</CellText>,
    }),
    // Both ways, so the search finds it with or without the dash.
    helper.accessor(
      ({ phone }) => (phone ? `${formatPhone(phone)} ${phone}` : ""),
      {
        id: "phone",
        header: "Telefon",
        cell: ({ row }) => (
          <span className="tabular-nums">
            {formatPhone(row.original.phone ?? "")}
          </span>
        ),
      }
    ),
    helper.accessor(({ lastSoldOn }) => lastSoldOn ?? "", {
      id: "lastSoldOn",
      header: "Belian terakhir",
      cell: ({ getValue }) =>
        getValue() ? (
          formatDay(getValue())
        ) : (
          <span className="text-muted-foreground">Belum ada</span>
        ),
    }),
    helper.display({
      id: "action",
      header: () => <span className="flex justify-end">Tindakan</span>,
      enableSorting: false,
      cell: ({ row: { original: customer } }) => (
        <TableActions
          about={customer.name}
          actions={[
            {
              label: "Sunting",
              icon: PencilIcon,
              isDisabled: isBusy,
              onPress: () => setDialog({ kind: "edit", customer }),
            },
            {
              label: "Buang",
              icon: Trash2Icon,
              tone: "danger",
              isDisabled: isBusy,
              onPress: () => setDialog({ kind: "remove", customer }),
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
        data={customers}
        getRowId={(customer) => customer.id}
        onRowOpen={(customer) => setDialog({ kind: "open", customer })}
        searchable
        searchPlaceholder="Cari nama atau telefon..."
        onAdd={() => setDialog({ kind: "add" })}
        addLabel="Tambah pelanggan"
        showColumnToggle={false}
        emptyIcon={<ContactIcon />}
        emptyTitle="Belum ada pelanggan"
        emptyDescription="Simpan nama dan telefon pelanggan, kemudian pilih mereka semasa menambah jualan."
      />
      <DialogPresence>
        {opened ? (
          <CustomerDetails
            customer={opened}
            onClose={close}
            onEdit={() => setDialog({ kind: "edit", customer: opened })}
            onRemove={() => setDialog({ kind: "remove", customer: opened })}
          />
        ) : null}
      </DialogPresence>
      <DialogPresence>
        {dialog?.kind === "add" || editing ? (
          <FormDialog
            sheet={{ id: "customer", width: 480, min: 400, max: 760 }}
            title={editing ? "Sunting pelanggan" : "Tambah pelanggan"}
            description="Hanya anda boleh melihatnya. Simpan apa yang perlu sahaja."
            submitLabel="Simpan"
            errorTitle="Tidak disimpan"
            onClose={close}
            onSubmit={async (form) => {
              const input = {
                name: String(form.get("name")),
                phone: String(form.get("phone")),
                ...readStreetFields(form),
                note: String(form.get("note")),
              }
              await unwrap(
                editing
                  ? editCustomerAction(editing.id, input)
                  : addCustomerAction(businessId, input, crypto.randomUUID())
              )
              close()
              toast.success(editing ? "Disimpan." : "Pelanggan ditambah.")
              router.refresh()
            }}
          >
            <TextField
              label="Nama"
              name="name"
              defaultValue={editing?.name}
              maxLength={200}
              required
            />
            <PhoneField
              label="Telefon (pilihan)"
              defaultValue={editing?.phone}
            />
            <FieldSet>
              <FieldLegend>Alamat (pilihan)</FieldLegend>
              <FieldDescription>
                Untuk penghantaran. Poskod mengisi bandar dan negeri.
              </FieldDescription>
              <StreetFields address={editing} />
            </FieldSet>
            <NotesField
              label="Nota (pilihan)"
              name="note"
              defaultValue={editing?.note ?? ""}
              placeholder="Contoh: suka kurang manis"
              maxLength={500}
            />
          </FormDialog>
        ) : null}
      </DialogPresence>
      <ConfirmDialog
        isOpen={removing !== undefined}
        onOpenChange={close}
        title={`Buang ${removing?.name}?`}
        description="Butiran pelanggan ini dipadam terus dan tidak boleh dipulihkan. Jualan kepadanya kekal, tanpa nama."
        confirmLabel="Buang"
        variant="destructive"
        onConfirm={() => {
          const { id } = removing!
          void run(() => unwrap(removeCustomerAction(id)), "Dibuang.")
        }}
      />
    </>
  )
}

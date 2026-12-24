"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { FingerprintIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import { TableActions } from "@/shared/components/data-table/table-actions"
import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { unwrap } from "@/shared/lib/action-result"
import { formatDate } from "@/shared/lib/format-date"

import { removePasskeyAction } from "../actions/passkey-actions"
import { addPasskey } from "../lib/browser-passkey"
import { MAX_PASSKEYS, type Passkey } from "../types/passkey"
import { AuthenticatorNameField } from "./authenticator-name-field"
import { ProofFields, readProof } from "./proof-fields"

const helper = createDataTableColumnHelper<Passkey>()

export function PasskeySettings({
  passkeys,
  hasSecondStep,
}: {
  passkeys: Passkey[]
  hasSecondStep: boolean
}) {
  const router = useRouter()
  const [dialog, setDialog] = useState<"add" | Passkey>()
  const close = () => setDialog(undefined)
  const done = (message: string) => {
    close()
    toast.success(message)
    router.refresh()
  }

  const columns = helper.columns([
    helper.accessor("name", { header: "Nama" }),
    helper.accessor(({ createdAt }) => formatDate(createdAt), {
      id: "createdAt",
      header: "Ditambah",
      enableSorting: false,
    }),
    helper.accessor(
      ({ lastUsedAt }) => (lastUsedAt ? formatDate(lastUsedAt) : "Belum"),
      { id: "lastUsedAt", header: "Terakhir digunakan", enableSorting: false }
    ),
    helper.display({
      id: "action",
      header: () => <span className="flex justify-end">Tindakan</span>,
      enableSorting: false,
      cell: ({ row: { original: passkey } }) => (
        <TableActions
          about={passkey.name}
          actions={[
            {
              label: "Buang",
              icon: Trash2Icon,
              tone: "danger",
              onPress: () => setDialog(passkey),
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
        data={passkeys}
        getRowId={(passkey) => passkey.id}
        detailTitle={(passkey) => passkey.name}
        paginate={false}
        onAdd={
          passkeys.length < MAX_PASSKEYS ? () => setDialog("add") : undefined
        }
        addLabel="Tambah passkey"
        showColumnToggle={false}
        emptyIcon={<FingerprintIcon />}
        emptyTitle="Belum ada passkey"
        emptyDescription="Tambah satu untuk log masuk tanpa menaip kata laluan."
      />
      <DialogPresence>
        {dialog === "add" ? (
          <FormDialog
            title="Tambah passkey"
            description="Selepas ini, peranti anda meminta cap jari, wajah atau PIN. Itu tidak dihantar kepada kami."
            submitLabel="Teruskan"
            errorTitle="Passkey tidak ditambah"
            onClose={close}
            onSubmit={async (form) => {
              await addPasskey(String(form.get("name")), readProof(form))
              done("Passkey ditambah.")
            }}
          >
            <AuthenticatorNameField />
            <ProofFields hasSecondStep={hasSecondStep} />
          </FormDialog>
        ) : null}
      </DialogPresence>
      <DialogPresence>
        {dialog && dialog !== "add" ? (
          <FormDialog
            title={`Buang ${dialog.name}?`}
            description="Passkey ini tidak boleh digunakan lagi untuk log masuk. Padam juga daripada pengurus kata laluan peranti anda."
            submitLabel="Buang"
            errorTitle="Tidak dapat dibuang"
            onClose={close}
            onSubmit={async (form) => {
              await unwrap(removePasskeyAction(dialog.id, readProof(form)))
              done(`${dialog.name} dibuang.`)
            }}
          >
            <ProofFields hasSecondStep={hasSecondStep} />
          </FormDialog>
        ) : null}
      </DialogPresence>
    </>
  )
}

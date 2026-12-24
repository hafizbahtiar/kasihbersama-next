"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { FingerprintIcon, PencilIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import { TableActions } from "@/shared/components/data-table/table-actions"
import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { TextField } from "@/shared/components/form/text-field"
import { unwrap } from "@/shared/lib/action-result"
import { AppError, messageForError } from "@/shared/lib/app-error"
import { formatDate } from "@/shared/lib/format-date"

import {
  removePasskeyAction,
  renamePasskeyAction,
} from "../actions/passkey-actions"
import { MAX_AUTHENTICATOR_NAME } from "../types/second-step"
import { addPasskey } from "../lib/browser-passkey"
import { MAX_PASSKEYS, PROOF_NEEDED, type Passkey } from "../types/passkey"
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
  const [dialog, setDialog] = useState<
    { kind: "proof" } | { kind: "rename" | "remove"; passkey: Passkey }
  >()
  const [isAdding, setIsAdding] = useState(false)
  const close = () => setDialog(undefined)
  const done = (message: string) => {
    close()
    toast.success(message)
    router.refresh()
  }
  const added = (name: string) => done(`Passkey ditambah sebagai "${name}".`)

  /** Straight to the browser's own dialog, unless signing in is a while ago. */
  async function add() {
    setIsAdding(true)
    try {
      added(await addPasskey())
    } catch (cause) {
      if (cause instanceof AppError && cause.code === PROOF_NEEDED) {
        setDialog({ kind: "proof" })
      } else {
        toast.error(messageForError(cause))
      }
    }
    setIsAdding(false)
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
              label: "Tukar nama",
              icon: PencilIcon,
              onPress: () => setDialog({ kind: "rename", passkey }),
            },
            {
              label: "Buang",
              icon: Trash2Icon,
              tone: "danger",
              onPress: () => setDialog({ kind: "remove", passkey }),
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
          passkeys.length < MAX_PASSKEYS
            ? () => {
                if (!isAdding) {
                  void add()
                }
              }
            : undefined
        }
        addLabel="Tambah passkey"
        showColumnToggle={false}
        emptyIcon={<FingerprintIcon />}
        emptyTitle="Belum ada passkey"
        emptyDescription="Tambah satu untuk log masuk tanpa menaip kata laluan."
      />
      <DialogPresence>
        {dialog?.kind === "proof" ? (
          <FormDialog
            title="Sahkan ini anda"
            description="Sudah lama sejak anda log masuk. Selepas ini, peranti anda meminta cap jari, wajah atau PIN."
            submitLabel="Teruskan"
            errorTitle="Passkey tidak ditambah"
            onClose={close}
            onSubmit={async (form) => added(await addPasskey(readProof(form)))}
          >
            <ProofFields hasSecondStep={hasSecondStep} />
          </FormDialog>
        ) : null}
      </DialogPresence>
      <DialogPresence>
        {dialog?.kind === "rename" ? (
          <FormDialog
            title="Tukar nama passkey"
            description="Nama ini membantu anda membezakan peranti anda."
            submitLabel="Simpan"
            errorTitle="Nama tidak ditukar"
            onClose={close}
            onSubmit={async (form) => {
              await unwrap(
                renamePasskeyAction(dialog.passkey.id, String(form.get("name")))
              )
              done("Nama ditukar.")
            }}
          >
            <TextField
              label="Nama"
              name="name"
              defaultValue={dialog.passkey.name}
              maxLength={MAX_AUTHENTICATOR_NAME}
              required
            />
          </FormDialog>
        ) : null}
      </DialogPresence>
      <DialogPresence>
        {dialog?.kind === "remove" ? (
          <FormDialog
            title={`Buang ${dialog.passkey.name}?`}
            description="Passkey ini tidak boleh digunakan lagi untuk log masuk. Padam juga daripada pengurus kata laluan peranti anda."
            submitLabel="Buang"
            errorTitle="Tidak dapat dibuang"
            onClose={close}
            onSubmit={async (form) => {
              await unwrap(
                removePasskeyAction(dialog.passkey.id, readProof(form))
              )
              done(`${dialog.passkey.name} dibuang.`)
            }}
          >
            <ProofFields hasSecondStep={hasSecondStep} />
          </FormDialog>
        ) : null}
      </DialogPresence>
    </>
  )
}

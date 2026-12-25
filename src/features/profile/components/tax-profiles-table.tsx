"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  BadgeCheckIcon,
  CopyIcon,
  FileTextIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { CellText } from "@/shared/components/data-table/cell-text"
import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import { TableActions } from "@/shared/components/data-table/table-actions"
import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { StatusChip } from "@/shared/components/feedback/status-chip"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"
import { messageForError } from "@/shared/lib/app-error"
import { formatDate } from "@/shared/lib/format-date"

import {
  addTaxProfileAction,
  checkTaxProfileAction,
  editTaxProfileAction,
  getTaxProfileAction,
  removeTaxProfileAction,
} from "../actions/tax-profile-actions"
import { kindOf } from "../lib/tax-profile"
import type { SavedAddress } from "../types/profile"
import type { TaxProfile, TaxProfileSummary } from "../types/tax-profile"
import { copyTaxProfile } from "./copy-tax-profile"
import { readTaxProfileFields, TaxProfileFields } from "./tax-profile-fields"

const helper = createDataTableColumnHelper<TaxProfileSummary>()

type Dialog =
  | { kind: "add" }
  | { kind: "edit"; profile: TaxProfile }
  | { kind: "remove"; profile: TaxProfileSummary }

export function TaxProfilesTable({
  profiles,
  addresses,
  contact,
  canCheck,
}: {
  profiles: TaxProfileSummary[]
  addresses: SavedAddress[]
  /** What a new one starts with. */
  contact: { email: string; phone: string }
  /** Whether LHDN can be asked. */
  canCheck: boolean
}) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [dialog, setDialog] = useState<Dialog>()
  const [isOpening, setIsOpening] = useState(false)
  const close = () => setDialog(undefined)
  const edit = async (id: string) => {
    setIsOpening(true)
    try {
      const profile = await unwrap(getTaxProfileAction(id))
      setDialog({ kind: "edit", profile })
    } catch (cause) {
      toast.error(messageForError(cause))
    }
    setIsOpening(false)
  }
  const editing = dialog?.kind === "edit" ? dialog.profile : undefined
  const removing = dialog?.kind === "remove" ? dialog.profile : undefined

  const columns = helper.columns([
    helper.accessor("name", {
      header: "Nama",
      cell: ({ getValue, row }) => (
        <>
          <CellText>{getValue()}</CellText>
          <span className="text-xs text-muted-foreground">
            {kindOf(row.original.idType)}
          </span>
        </>
      ),
    }),
    helper.accessor("tin", {
      header: "TIN",
      cell: ({ getValue, row }) =>
        row.original.isReadable ? getValue() || "-" : "Isi semula",
    }),
    ...(canCheck
      ? [
          helper.accessor(({ checkedAt }) => (checkedAt ? "yes" : "no"), {
            id: "check",
            header: "LHDN",
            filterFn: "equalsString",
            cell: ({ row: { original: profile } }) =>
              profile.checkedAt ? (
                <span className="flex flex-col items-start gap-0.5">
                  <StatusChip tone="positive" label="Sepadan" />
                  <span className="text-xs text-muted-foreground">
                    {formatDate(profile.checkedAt)}
                  </span>
                </span>
              ) : (
                <StatusChip label="Belum disemak" />
              ),
          }),
        ]
      : []),
    helper.display({
      id: "action",
      header: () => <span className="flex justify-end">Tindakan</span>,
      enableSorting: false,
      cell: ({ row: { original: profile } }) => (
        <TableActions
          about={profile.name}
          actions={[
            {
              label: "Salin untuk penjual",
              icon: CopyIcon,
              onPress: () =>
                void copyTaxProfile(unwrap(getTaxProfileAction(profile.id))),
            },
            canCheck &&
              !profile.checkedAt &&
              profile.hasBoth && {
                label: "Semak dengan LHDN",
                icon: BadgeCheckIcon,
                isDisabled: isBusy,
                onPress: () =>
                  void run(
                    () => unwrap(checkTaxProfileAction(profile.id)),
                    "TIN dan nombor pengenalan sepadan dalam rekod LHDN."
                  ),
              },
            {
              label: "Sunting",
              icon: PencilIcon,
              isDisabled: isBusy || isOpening,
              onPress: () => void edit(profile.id),
            },
            {
              label: "Padam",
              icon: Trash2Icon,
              tone: "danger",
              isDisabled: isBusy,
              onPress: () => setDialog({ kind: "remove", profile }),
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
        data={profiles}
        getRowId={(profile) => profile.id}
        detailTitle={(profile) => profile.name}
        onAdd={() => setDialog({ kind: "add" })}
        addLabel="Tambah maklumat"
        showColumnToggle={false}
        emptyIcon={<FileTextIcon />}
        emptyTitle="Belum ada maklumat cukai"
        emptyDescription="Simpan sekali, kemudian salin setiap kali penjual memintanya."
      />
      <DialogPresence>
        {dialog?.kind === "add" || editing ? (
          <FormDialog
            title={editing ? "Sunting maklumat" : "Tambah maklumat"}
            description="Hanya anda melihatnya. TIN dan nombor pengenalan disulitkan."
            submitLabel={editing ? "Simpan" : "Tambah"}
            errorTitle={editing ? "Tidak disimpan" : "Tidak ditambah"}
            sheet={{ id: "tax-profile", width: 520, min: 420, max: 760 }}
            onClose={close}
            onSubmit={async (form) => {
              const input = readTaxProfileFields(form)
              await unwrap(
                editing
                  ? editTaxProfileAction(editing.id, input)
                  : addTaxProfileAction(input, crypto.randomUUID())
              )
              close()
              router.refresh()
            }}
          >
            <TaxProfileFields
              profile={editing ?? contact}
              addresses={addresses}
            />
          </FormDialog>
        ) : null}
      </DialogPresence>
      <ConfirmDialog
        isOpen={removing !== undefined}
        onOpenChange={close}
        title={`Padam ${removing?.name}?`}
        description="Maklumat cukai ini dipadam terus dan tidak boleh dipulihkan."
        confirmLabel="Padam"
        variant="destructive"
        onConfirm={() => {
          if (removing) {
            void run(
              () => unwrap(removeTaxProfileAction(removing.id)),
              `${removing.name} dipadam.`
            )
          }
        }}
      />
    </>
  )
}

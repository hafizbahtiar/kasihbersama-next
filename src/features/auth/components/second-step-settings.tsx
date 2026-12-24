"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { SmartphoneIcon } from "lucide-react"
import { toast } from "sonner"

import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import {
  TableActionButton,
  TableActions,
} from "@/shared/components/data-table/table-actions"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { ResponsiveDialog } from "@/shared/components/dialog/responsive-dialog"
import { StatusChip } from "@/shared/components/feedback/status-chip"
import { Button, LinkButton } from "@/shared/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card"
import { unwrap } from "@/shared/lib/action-result"
import { formatDate } from "@/shared/lib/format-date"

import {
  removeAuthenticatorAction,
  renewBackupCodesAction,
} from "../actions/second-step-actions"
import {
  MAX_AUTHENTICATORS,
  type Authenticator,
  type SecondStepStatus,
} from "../types/second-step"
import { BackupCodes } from "./backup-codes"
import { PasswordField } from "./password-field"
import { SecondStepCodeField } from "./second-step-code-field"

const SETUP_PATH = "/security/two-step"

const helper = createDataTableColumnHelper<Authenticator>()

type Dialog =
  | { kind: "remove"; app: Authenticator }
  | { kind: "renew" }
  | { kind: "codes"; codes: string[] }

type SecondStepSettingsProps = SecondStepStatus & {
  /** Super admins must keep at least one app. */
  isRequired: boolean
}

export function SecondStepSettings({
  apps,
  backupCodesLeft,
  isRequired,
}: SecondStepSettingsProps) {
  const router = useRouter()
  const [dialog, setDialog] = useState<Dialog>()
  const close = () => setDialog(undefined)
  const isOn = apps.length > 0
  const isLast = apps.length === 1

  const columns = helper.columns([
    helper.accessor("name", { header: "Peranti" }),
    helper.accessor((app) => formatDate(app.createdAt), {
      id: "createdAt",
      header: "Disambungkan",
      enableSorting: false,
    }),
    helper.display({
      id: "action",
      header: () => <span className="flex justify-end">Tindakan</span>,
      enableSorting: false,
      cell: ({ row: { original: app } }) => (
        <TableActions>
          <TableActionButton
            tone="danger"
            isDisabled={isRequired && isLast}
            onPress={() => setDialog({ kind: "remove", app })}
          >
            Buang
          </TableActionButton>
        </TableActions>
      ),
    }),
  ])

  const proof = (
    <>
      <PasswordField />
      <SecondStepCodeField
        isBackup
        label="Kod daripada aplikasi, atau kod sandaran"
      />
    </>
  )

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Pengesahan dua langkah</h2>
          </CardTitle>
          <CardDescription>
            Selepas kata laluan, isi kod daripada aplikasi pengesah pada telefon
            anda. Jadi, kata laluan sahaja tidak cukup untuk log masuk.
            {isRequired ? " Akaun super admin mesti menggunakannya." : null}
          </CardDescription>
          <CardAction>
            <StatusChip
              tone={isOn ? "positive" : "neutral"}
              label={isOn ? "Hidup" : "Mati"}
            />
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-x-4 gap-y-3">
          {isOn ? (
            <>
              <p className="text-sm">
                {backupCodesLeft} kod sandaran belum digunakan.
              </p>
              <Button
                variant="outline"
                size="sm"
                onPress={() => setDialog({ kind: "renew" })}
              >
                Buat kod baharu
              </Button>
            </>
          ) : (
            <LinkButton href={SETUP_PATH}>Hidupkan</LinkButton>
          )}
        </CardContent>
      </Card>
      {isOn ? (
        <DataTable
          columns={columns}
          data={apps}
          getRowId={(app) => app.id}
          paginate={false}
          toolbarStart={
            <p className="text-sm text-muted-foreground">
              {isLast
                ? "Tambah peranti kedua, supaya anda masih boleh masuk jika telefon ini hilang."
                : "Kod daripada mana-mana peranti ini boleh digunakan."}
            </p>
          }
          onAdd={
            apps.length < MAX_AUTHENTICATORS
              ? () => router.push(SETUP_PATH)
              : undefined
          }
          addLabel="Tambah peranti"
          showColumnToggle={false}
          emptyIcon={<SmartphoneIcon />}
        />
      ) : null}
      {dialog?.kind === "remove" ? (
        <FormDialog
          title={
            isLast
              ? "Matikan pengesahan dua langkah?"
              : `Buang ${dialog.app.name}?`
          }
          description={
            isLast
              ? "Ini peranti terakhir anda. Selepas ini, sesiapa yang tahu kata laluan anda boleh log masuk."
              : "Kod daripada peranti ini tidak boleh digunakan lagi. Peranti lain tidak berubah."
          }
          submitLabel={isLast ? "Matikan" : "Buang"}
          errorTitle="Tidak dapat dibuang"
          onClose={close}
          onSubmit={async (form) => {
            await unwrap(
              removeAuthenticatorAction(
                String(form.get("password")),
                dialog.app.id,
                String(form.get("code"))
              )
            )
            close()
            toast.success(
              isLast
                ? "Pengesahan dua langkah dimatikan."
                : `${dialog.app.name} dibuang.`
            )
            router.refresh()
          }}
        >
          {proof}
        </FormDialog>
      ) : null}
      {dialog?.kind === "renew" ? (
        <FormDialog
          title="Buat kod sandaran baharu?"
          description="Semua kod sandaran lama berhenti berfungsi."
          submitLabel="Buat kod"
          errorTitle="Tidak dapat dibuat"
          onClose={close}
          onSubmit={async (form) => {
            const codes = await unwrap(
              renewBackupCodesAction(
                String(form.get("password")),
                String(form.get("code"))
              )
            )
            setDialog({ kind: "codes", codes })
            router.refresh()
          }}
        >
          {proof}
        </FormDialog>
      ) : null}
      {dialog?.kind === "codes" ? (
        <ResponsiveDialog
          isOpen
          onOpenChange={close}
          title="Kod sandaran baharu"
          description="Simpan di tempat selamat, bukan pada telefon yang sama."
          footer={<Button onPress={close}>Sudah simpan</Button>}
        >
          <BackupCodes codes={dialog.codes} />
        </ResponsiveDialog>
      ) : null}
    </>
  )
}

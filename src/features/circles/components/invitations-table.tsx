"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { MailIcon, Undo2Icon } from "lucide-react"
import { toast } from "sonner"

import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { CellText } from "@/shared/components/data-table/cell-text"
import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import { TableActions } from "@/shared/components/data-table/table-actions"
import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import { Field, FieldLabel } from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"
import { unwrap } from "@/shared/lib/action-result"
import { formatDate } from "@/shared/lib/format-date"

import { inviteAction, revokeInvitationAction } from "../actions/circle-actions"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { ROLE_LABELS } from "../lib/labels"
import { canManage, managedRoles } from "../lib/permissions"
import type { Circle, CircleInvitation } from "../types/circle"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { RoleField } from "./role-field"

const helper = createDataTableColumnHelper<CircleInvitation>()

export function InvitationsTable({
  circle,
  invitations,
}: {
  circle: Circle
  invitations: CircleInvitation[]
}) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [isInviting, setIsInviting] = useState(false)
  const [revoking, setRevoking] = useState<CircleInvitation>()

  const columns = helper.columns([
    helper.accessor("email", {
      header: "E-mel",
      cell: ({ getValue }) => <CellText>{getValue()}</CellText>,
    }),
    helper.accessor((invitation) => ROLE_LABELS[invitation.role], {
      id: "role",
      header: "Peranan",
    }),
    helper.accessor((invitation) => formatDate(invitation.expiresAt), {
      id: "expiresAt",
      header: "Sah hingga",
      enableSorting: false,
    }),
    helper.display({
      id: "action",
      header: () => <span className="flex justify-end">Tindakan</span>,
      enableSorting: false,
      cell: ({ row: { original: invitation } }) =>
        canManage(circle.role, invitation.role) ? (
          <TableActions
            about={invitation.email}
            actions={[
              {
                label: "Tarik balik",
                icon: Undo2Icon,
                tone: "danger",
                isDisabled: isBusy,
                onPress: () => setRevoking(invitation),
              },
            ]}
          />
        ) : null,
    }),
  ])

  return (
    <>
      <DataTable
        columns={columns}
        data={invitations}
        getRowId={(invitation) => invitation.id}
        detailTitle={(invitation) => invitation.email}
        onAdd={() => setIsInviting(true)}
        addLabel="Jemput ahli"
        showColumnToggle={false}
        emptyIcon={<MailIcon />}
        emptyTitle="Tiada jemputan menunggu"
        emptyDescription="Jemput ahli keluarga dengan alamat e-mel mereka."
      />
      <DialogPresence>
        {isInviting ? (
          <FormDialog
            title="Jemput ahli"
            description="Mereka log masuk atau mendaftar dengan e-mel ini, kemudian menerima jemputan. Sah selama 14 hari."
            submitLabel="Jemput"
            errorTitle="Jemputan tidak dibuat"
            onClose={() => setIsInviting(false)}
            onSubmit={async (form) => {
              const email = String(form.get("email"))
              const isEmailSent = await unwrap(
                inviteAction(circle.id, email, String(form.get("role")))
              )
              setIsInviting(false)
              router.refresh()
              if (isEmailSent) {
                toast.success(`Jemputan dihantar ke ${email}.`)
              } else {
                toast.warning(
                  `Jemputan disimpan, tetapi e-mel tidak dihantar. Beritahu ${email} supaya log masuk untuk menerimanya.`
                )
              }
            }}
          >
            <Field>
              <FieldLabel htmlFor="invite-email">E-mel</FieldLabel>
              <Input
                id="invite-email"
                name="email"
                type="email"
                autoComplete="off"
                autoFocus
                required
              />
            </Field>
            <RoleField
              roles={managedRoles(circle.role)}
              defaultRole="caregiver"
            />
          </FormDialog>
        ) : null}
      </DialogPresence>
      <ConfirmDialog
        isOpen={revoking !== undefined}
        onOpenChange={() => setRevoking(undefined)}
        title="Tarik balik jemputan?"
        description={`${revoking?.email} tidak lagi boleh menyertai circle dengan jemputan ini.`}
        confirmLabel="Tarik balik"
        variant="destructive"
        onConfirm={() => {
          if (revoking) {
            void run(
              () => unwrap(revokeInvitationAction(circle.id, revoking.id)),
              "Jemputan ditarik balik."
            )
          }
        }}
      />
    </>
  )
}

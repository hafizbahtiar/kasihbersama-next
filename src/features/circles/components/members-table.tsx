"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import {
  TableActionButton,
  TableActions,
} from "@/shared/components/data-table/table-actions"
import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import { unwrap } from "@/shared/lib/action-result"

import {
  changeRoleAction,
  removeMemberAction,
  transferOwnershipAction,
} from "../actions/circle-actions"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { ROLE_LABELS } from "../lib/labels"
import { canManage, managedRoles } from "../lib/permissions"
import type { Circle, CircleMember, InvitableRole } from "../types/circle"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { formatDate } from "@/shared/lib/format-date"
import { RoleField } from "./role-field"

const helper = createDataTableColumnHelper<CircleMember>()

type Dialog = { kind: "role" | "owner" | "remove"; member: CircleMember }

export function MembersTable({
  circle,
  members,
  userId,
}: {
  circle: Circle
  members: CircleMember[]
  userId: string
}) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [dialog, setDialog] = useState<Dialog>()
  const isManager = managedRoles(circle.role).length > 0
  const close = () => setDialog(undefined)
  const ask = (kind: Dialog["kind"], member: CircleMember) => () =>
    setDialog({ kind, member })

  const columns = helper.columns([
    // One column, so the buttons fit. The search finds both.
    helper.accessor((member) => `${member.displayName} ${member.email ?? ""}`, {
      id: "name",
      header: "Nama",
      cell: ({ row: { original: member } }) => (
        <div>
          <p>
            {member.displayName}
            {member.userId === userId ? " (anda)" : ""}
          </p>
          {member.email ? (
            <p className="text-muted-foreground">{member.email}</p>
          ) : null}
        </div>
      ),
    }),
    helper.accessor((member) => ROLE_LABELS[member.role], {
      id: "role",
      header: "Peranan",
    }),
    ...(isManager
      ? []
      : [
          // Managers find this in the history, and need the room for buttons.
          helper.accessor((member) => formatDate(member.joinedAt), {
            id: "joinedAt",
            header: "Menyertai",
            enableSorting: false,
          }),
        ]),
    ...(isManager
      ? [
          helper.display({
            id: "action",
            header: () => <span className="flex justify-end">Tindakan</span>,
            enableSorting: false,
            cell: ({ row: { original: member } }) =>
              canManage(circle.role, member.role) ? (
                <TableActions>
                  <TableActionButton
                    isDisabled={isBusy}
                    onPress={ask("role", member)}
                  >
                    Tukar peranan
                  </TableActionButton>
                  {circle.role === "owner" ? (
                    <TableActionButton
                      isDisabled={isBusy}
                      onPress={ask("owner", member)}
                    >
                      Jadikan pemilik
                    </TableActionButton>
                  ) : null}
                  <TableActionButton
                    tone="danger"
                    isDisabled={isBusy}
                    onPress={ask("remove", member)}
                  >
                    Buang
                  </TableActionButton>
                </TableActions>
              ) : null,
          }),
        ]
      : []),
  ])

  return (
    <>
      <DataTable
        columns={columns}
        data={members}
        getRowId={(member) => member.userId}
        pageSize={10}
        searchable
        searchPlaceholder="Cari ahli..."
      />
      {dialog?.kind === "role" ? (
        <FormDialog
          title={`Tukar peranan ${dialog.member.displayName}`}
          description="Berkuat kuasa serta-merta. Jemputan yang dihantarnya ditarik balik."
          submitLabel="Tukar"
          errorTitle="Peranan tidak ditukar"
          onClose={close}
          onSubmit={async (form) => {
            await unwrap(
              changeRoleAction(
                circle.id,
                dialog.member.userId,
                String(form.get("role"))
              )
            )
            close()
            router.refresh()
          }}
        >
          <RoleField
            roles={managedRoles(circle.role)}
            defaultRole={dialog.member.role as InvitableRole}
          />
        </FormDialog>
      ) : null}
      <ConfirmDialog
        isOpen={dialog?.kind === "owner"}
        onOpenChange={close}
        title={`Jadikan ${dialog?.member.displayName} pemilik?`}
        description="Anda menjadi pentadbir, dan hanya pemilik baharu boleh memulangkannya."
        confirmLabel="Serahkan"
        onConfirm={() => {
          if (dialog) {
            void run(
              () =>
                unwrap(
                  transferOwnershipAction(circle.id, dialog.member.userId)
                ),
              `${dialog.member.displayName} kini pemilik circle.`
            )
          }
        }}
      />
      <ConfirmDialog
        isOpen={dialog?.kind === "remove"}
        onOpenChange={close}
        title={`Buang ${dialog?.member.displayName}?`}
        description="Ahli ini tidak lagi boleh membuka circle. Anda boleh menjemputnya semula."
        confirmLabel="Buang"
        variant="destructive"
        onConfirm={() => {
          if (dialog) {
            void run(
              () => unwrap(removeMemberAction(circle.id, dialog.member.userId)),
              `${dialog.member.displayName} dibuang daripada circle.`
            )
          }
        }}
      />
    </>
  )
}

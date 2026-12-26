"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { CrownIcon, Trash2Icon, UserCogIcon } from "lucide-react"

import type { SharedProfile } from "@/features/profile/types/profile"
import { UserAvatar } from "@/shared/components/avatar/user-avatar"
import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { TextLink } from "@/shared/components/navigation/text-link"
import { ProofFields, readProof } from "@/features/auth/components/proof-fields"
import { CellText } from "@/shared/components/data-table/cell-text"
import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import { TableActions } from "@/shared/components/data-table/table-actions"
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
import { formatDate, formatDay } from "@/shared/lib/format-date"
import { formatPhone } from "@/shared/lib/format-phone"
import { RoleField } from "./role-field"

const helper = createDataTableColumnHelper<CircleMember>()

function MemberProfile({ profile }: { profile?: SharedProfile }) {
  return (
    <>
      {profile?.phone ? (
        <TextLink href={`tel:${profile.phone}`}>
          {formatPhone(profile.phone)}
        </TextLink>
      ) : null}
      {profile?.birthDate ? (
        <p className="text-muted-foreground">
          Lahir {formatDay(profile.birthDate)}
        </p>
      ) : null}
    </>
  )
}

type Dialog = { kind: "role" | "owner" | "remove"; member: CircleMember }

export function MembersTable({
  circle,
  members,
  userId,
  profiles,
  hasSecondStep,
}: {
  circle: Circle
  members: CircleMember[]
  userId: string
  /** What each member chose to show this circle, by their id. */
  profiles: Record<string, SharedProfile>
  hasSecondStep: boolean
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
        <div className="flex items-start gap-3">
          <UserAvatar name={member.displayName} avatarId={member.avatarId} />
          <div className="min-w-0">
            <div className="flex gap-1">
              <CellText>{member.displayName}</CellText>
              {member.userId === userId ? "(anda)" : null}
            </div>
            {member.email ? (
              <div className="text-muted-foreground">
                <CellText>{member.email}</CellText>
              </div>
            ) : null}
            <MemberProfile profile={profiles[member.userId]} />
          </div>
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
                <TableActions
                  about={member.displayName}
                  actions={[
                    {
                      label: "Tukar peranan",
                      icon: UserCogIcon,
                      isDisabled: isBusy,
                      onPress: ask("role", member),
                    },
                    circle.role === "owner" && {
                      label: "Jadikan pemilik",
                      icon: CrownIcon,
                      isDisabled: isBusy,
                      onPress: ask("owner", member),
                    },
                    {
                      label: "Buang",
                      icon: Trash2Icon,
                      tone: "danger",
                      isDisabled: isBusy,
                      onPress: ask("remove", member),
                    },
                  ]}
                />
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
        detailTitle={(member) => member.displayName}
        pageSize={10}
        searchable
        searchPlaceholder="Cari ahli..."
      />
      <DialogPresence>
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
      </DialogPresence>
      <DialogPresence>
        {dialog?.kind === "owner" ? (
          <FormDialog
            title={`Jadikan ${dialog.member.displayName} pemilik?`}
            description="Anda menjadi pentadbir. Pemilik baharu boleh memadam circle ini, dan hanya dia boleh memulangkannya."
            submitLabel="Serahkan"
            errorTitle="Circle tidak diserahkan"
            onClose={close}
            onSubmit={async (form) => {
              await unwrap(
                transferOwnershipAction(
                  circle.id,
                  dialog.member.userId,
                  readProof(form)
                )
              )
              close()
              toast.success(`${dialog.member.displayName} kini pemilik circle.`)
              router.refresh()
            }}
          >
            <ProofFields hasSecondStep={hasSecondStep} />
          </FormDialog>
        ) : null}
      </DialogPresence>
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

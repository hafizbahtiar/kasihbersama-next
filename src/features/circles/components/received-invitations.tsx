"use client"

import { CheckIcon, XIcon } from "lucide-react"

import { CellText } from "@/shared/components/data-table/cell-text"
import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import { TableActions } from "@/shared/components/data-table/table-actions"
import { unwrap } from "@/shared/lib/action-result"

import {
  acceptInvitationAction,
  declineInvitationAction,
} from "../actions/circle-actions"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { formatDate } from "@/shared/lib/format-date"
import { ROLE_LABELS } from "../lib/labels"
import type { ReceivedInvitation } from "../types/circle"

const helper = createDataTableColumnHelper<ReceivedInvitation>()

export function ReceivedInvitations({
  invitations,
}: {
  invitations: ReceivedInvitation[]
}) {
  const { run, isBusy } = useQuickAction()
  const columns = helper.columns([
    helper.accessor("circleName", {
      header: "Circle",
      cell: ({ getValue }) => <CellText>{getValue()}</CellText>,
    }),
    helper.accessor((row) => row.invitedBy ?? "Akaun yang sudah dipadam", {
      id: "invitedBy",
      header: "Dijemput oleh",
      cell: ({ getValue }) => <CellText>{getValue()}</CellText>,
    }),
    helper.accessor((row) => ROLE_LABELS[row.role], {
      id: "role",
      header: "Peranan",
    }),
    helper.accessor((row) => formatDate(row.expiresAt), {
      id: "expiresAt",
      header: "Sah hingga",
      enableSorting: false,
    }),
    helper.display({
      id: "action",
      header: () => <span className="flex justify-end">Tindakan</span>,
      enableSorting: false,
      cell: ({ row }) => (
        <TableActions
          about={row.original.circleName}
          actions={[
            {
              label: "Terima",
              icon: CheckIcon,
              isDisabled: isBusy,
              onPress: () =>
                void run(
                  () => unwrap(acceptInvitationAction(row.original.id)),
                  `Anda kini ahli ${row.original.circleName}.`
                ),
            },
            {
              label: "Tolak",
              icon: XIcon,
              isDisabled: isBusy,
              onPress: () =>
                void run(
                  () => unwrap(declineInvitationAction(row.original.id)),
                  "Jemputan ditolak."
                ),
            },
          ]}
        />
      ),
    }),
  ])

  return (
    <DataTable
      columns={columns}
      data={invitations}
      getRowId={(invitation) => invitation.id}
      detailTitle={(invitation) => invitation.circleName}
      toolbarStart={
        <div>
          <h2 className="text-lg font-semibold">Jemputan untuk anda</h2>
          <p className="text-sm text-muted-foreground">
            Terima hanya daripada orang yang anda kenali.
          </p>
        </div>
      }
      showColumnToggle={false}
    />
  )
}

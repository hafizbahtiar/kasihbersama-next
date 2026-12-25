"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { PencilIcon, Trash2Icon, UsersRoundIcon } from "lucide-react"

import { canManagePersons } from "@/features/circles/lib/permissions"
import type { Circle, CircleMember } from "@/features/circles/types/circle"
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
  addPersonAction,
  removePersonAction,
  updatePersonAction,
} from "../actions/person-actions"
import type { Person } from "../types/person"
import { PersonFields, readPersonFields } from "./person-fields"

const helper = createDataTableColumnHelper<Person>()

type Dialog = { kind: "add" } | { kind: "edit" | "remove"; person: Person }

export function PersonsTable({
  circle,
  persons,
  members,
}: {
  circle: Circle
  persons: Person[]
  members: CircleMember[]
}) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [dialog, setDialog] = useState<Dialog>()
  const isManager = canManagePersons(circle.role)
  const close = () => setDialog(undefined)
  const editing = dialog?.kind === "edit" ? dialog.person : undefined
  const removing = dialog?.kind === "remove" ? dialog.person : undefined

  const columns = helper.columns([
    helper.accessor("fullName", {
      header: "Nama",
      cell: ({ getValue }) => <CellText>{getValue()}</CellText>,
    }),
    helper.accessor((person) => person.linkedName ?? "Tiada", {
      id: "account",
      header: "Akaun",
      cell: ({ getValue }) => <CellText>{getValue()}</CellText>,
    }),
    ...(isManager
      ? [
          helper.display({
            id: "action",
            header: () => <span className="flex justify-end">Tindakan</span>,
            enableSorting: false,
            cell: ({ row: { original: person } }) => (
              <TableActions
                about={person.fullName}
                actions={[
                  {
                    label: "Sunting",
                    icon: PencilIcon,
                    isDisabled: isBusy,
                    onPress: () => setDialog({ kind: "edit", person }),
                  },
                  {
                    label: "Buang",
                    icon: Trash2Icon,
                    tone: "danger",
                    isDisabled: isBusy,
                    onPress: () => setDialog({ kind: "remove", person }),
                  },
                ]}
              />
            ),
          }),
        ]
      : []),
  ])

  return (
    <>
      <DataTable
        columns={columns}
        data={persons}
        getRowId={(person) => person.id}
        detailTitle={(person) => person.fullName}
        onAdd={isManager ? () => setDialog({ kind: "add" }) : undefined}
        addLabel="Tambah profil"
        showColumnToggle={false}
        emptyIcon={<UsersRoundIcon />}
        emptyTitle="Belum ada profil"
        emptyDescription={
          isManager
            ? "Tambah anak, ibu, ayah atau sesiapa dalam keluarga, supaya tugasan boleh dibuat untuk mereka. Mereka tidak perlu ada akaun."
            : "Pemilik atau pentadbir circle boleh menambahnya."
        }
      />
      <DialogPresence>
        {dialog?.kind === "add" || editing ? (
          <FormDialog
            title={editing ? "Sunting profil" : "Tambah profil"}
            description="Semua ahli circle boleh melihatnya."
            submitLabel={editing ? "Simpan" : "Tambah"}
            errorTitle={editing ? "Tidak disimpan" : "Tidak ditambah"}
            onClose={close}
            onSubmit={async (form) => {
              const { name, linkedUserId } = readPersonFields(form)
              await unwrap(
                editing
                  ? updatePersonAction(
                      circle.id,
                      editing.id,
                      name,
                      linkedUserId
                    )
                  : addPersonAction(
                      circle.id,
                      name,
                      linkedUserId,
                      crypto.randomUUID()
                    )
              )
              close()
              router.refresh()
            }}
          >
            <PersonFields
              person={editing}
              accounts={members.filter(
                ({ userId }) =>
                  userId === editing?.linkedUserId ||
                  !persons.some(({ linkedUserId }) => linkedUserId === userId)
              )}
            />
          </FormDialog>
        ) : null}
      </DialogPresence>
      <ConfirmDialog
        isOpen={removing !== undefined}
        onOpenChange={close}
        title={`Buang ${removing?.fullName}?`}
        description="Nama dan tugasannya hilang daripada senarai untuk semua ahli. Anda tidak boleh memulihkannya sendiri. Jika mereka ahli circle, keahlian itu kekal."
        confirmLabel="Buang"
        variant="destructive"
        onConfirm={() => {
          if (removing) {
            void run(
              () => unwrap(removePersonAction(circle.id, removing.id)),
              `${removing.fullName} dibuang daripada senarai.`
            )
          }
        }}
      />
    </>
  )
}

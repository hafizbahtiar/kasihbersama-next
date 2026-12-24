"use client"

import {
  canDoTasks,
  canManagePersons,
} from "@/features/circles/lib/permissions"
import type { Circle } from "@/features/circles/types/circle"
import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { ChoiceField } from "@/shared/components/form/choice-field"
import { unwrap } from "@/shared/lib/action-result"

import {
  addEventAction,
  editEventAction,
  removeEventAction,
} from "../actions/event-actions"
import type { FamilyEvent, FamilyEventInput } from "../types/calendar"
import { EventFields, readEventFields } from "./event-fields"

export type EventRef = { circle: Circle; event: FamilyEvent }

export const canRemove = ({ circle, event }: EventRef, userId: string) =>
  canDoTasks(circle.role) &&
  (event.createdBy === userId || canManagePersons(circle.role))

/** Adds an event, or changes `editing`. */
export function EventForm({
  writable,
  day,
  editing,
  isAll,
  onSaved,
  onClose,
}: {
  /** The circles a new one can go in. */
  writable: Circle[]
  /** The date a new one starts with. */
  day: string
  editing?: EventRef
  isAll?: boolean
  onSaved: (event: FamilyEventInput) => void
  onClose: () => void
}) {
  return (
    <FormDialog
      title={editing ? "Sunting acara" : "Tambah acara"}
      description={
        editing && isAll
          ? `Semua ahli ${editing.circle.name} boleh melihatnya.`
          : "Semua ahli circle boleh melihatnya."
      }
      submitLabel={editing ? "Simpan" : "Tambah"}
      errorTitle={editing ? "Tidak disimpan" : "Tidak ditambah"}
      onClose={onClose}
      onSubmit={async (form) => {
        const input = readEventFields(form)
        await unwrap(
          editing
            ? editEventAction(editing.circle.id, editing.event.id, input)
            : addEventAction(
                String(form.get("circleId") ?? writable[0].id),
                input
              )
        )
        onClose()
        onSaved(input)
      }}
    >
      {!editing && writable.length > 1 ? (
        <ChoiceField
          label="Circle"
          name="circleId"
          defaultValue={writable[0].id}
          options={writable.map(({ id, name }) => ({ value: id, label: name }))}
        />
      ) : null}
      <EventFields event={editing?.event} day={day} />
    </FormDialog>
  )
}

export function RemoveEvent({
  removing,
  run,
  onClose,
}: {
  removing: EventRef
  run: (work: () => Promise<unknown>, done: string) => Promise<void>
  onClose: () => void
}) {
  return (
    <ConfirmDialog
      isOpen
      onOpenChange={onClose}
      title={`Buang ${removing.event.title}?`}
      description="Acara ini dibuang untuk semua ahli dan tidak boleh dipulihkan."
      confirmLabel="Buang"
      variant="destructive"
      onConfirm={() => {
        void run(
          () =>
            unwrap(removeEventAction(removing.circle.id, removing.event.id)),
          "Acara dibuang."
        )
      }}
    />
  )
}

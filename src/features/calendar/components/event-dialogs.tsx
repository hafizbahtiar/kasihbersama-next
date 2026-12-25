"use client"

import type { Circle } from "@/features/circles/types/circle"
import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { unwrap } from "@/shared/lib/action-result"

import {
  addEventAction,
  editEventAction,
  removeEventAction,
} from "../actions/event-actions"
import type {
  EventId,
  EventRef,
  FamilyEvent,
  FamilyEventInput,
} from "../types/calendar"
import { AudienceField, readAudienceField } from "./audience-field"
import { EventFields, readEventFields } from "./event-fields"

const idsOf = (refs: EventRef[]): EventId[] =>
  refs.map(({ circle, event }) => ({
    circleId: circle?.id ?? null,
    eventId: event.id,
  }))

const contentOf = (event: FamilyEvent): FamilyEventInput => ({
  title: event.title,
  day: event.day,
  startsAt: event.startsAt,
  endsOn: event.endsOn,
  endsAt: event.endsAt,
  place: event.place,
  label: event.label,
  notes: event.notes,
  repeat: event.repeat,
})

const circleNames = (refs: EventRef[]) =>
  refs.flatMap(({ circle }) => circle?.name ?? []).join(", ")

/** Adds an event, or changes `editing`, which is one event in its circles. */
export function EventForm({
  writable = [],
  circleId,
  day,
  editing,
  onSaved,
  onClose,
}: {
  /** The circles a new one can go in. */
  writable?: Circle[]
  /** The circle a new one starts with. */
  circleId?: string | null
  /** The date a new one starts with. */
  day: string
  editing?: EventRef[]
  onSaved: (event: FamilyEventInput) => void
  onClose: () => void
}) {
  const names = editing && circleNames(editing)
  const repeats = editing?.[0].event.repeat
  return (
    <FormDialog
      title={editing ? "Sunting acara" : "Tambah acara"}
      description={
        !editing
          ? "Simpan untuk diri sendiri, satu circle atau semuanya."
          : names
            ? `Berubah untuk semua ahli ${names}${repeats ? ", pada setiap tahun" : ""}.`
            : `Hanya anda yang melihatnya.${repeats ? " Berubah pada setiap tahun." : ""}`
      }
      sheet={{ id: "event", width: 480, min: 400, max: 720 }}
      submitLabel={editing ? "Simpan" : "Tambah"}
      errorTitle={editing ? "Tidak disimpan" : "Tidak ditambah"}
      onClose={onClose}
      onSubmit={async (form) => {
        const input = readEventFields(form)
        await unwrap(
          editing
            ? editEventAction(
                idsOf(editing),
                input,
                contentOf(editing[0].event)
              )
            : addEventAction(
                readAudienceField(form, writable),
                input,
                crypto.randomUUID()
              )
        )
        onClose()
        onSaved(input)
      }}
    >
      <EventFields event={editing?.[0].event} day={day} />
      {!editing && writable.length ? (
        <AudienceField circles={writable} defaultCircleId={circleId} />
      ) : null}
    </FormDialog>
  )
}

export function RemoveEvent({
  removing,
  run,
  onClose,
}: {
  removing: EventRef[]
  run: (work: () => Promise<unknown>, done: string) => Promise<void>
  onClose: () => void
}) {
  const names = circleNames(removing)
  return (
    <ConfirmDialog
      isOpen
      onOpenChange={onClose}
      title={`Buang ${removing[0].event.title}?`}
      description={`Acara ini${removing[0].event.repeat ? " dan semua ulangannya" : ""} dibuang${
        names ? ` untuk semua ahli ${names}` : ""
      } dan tidak boleh dipulihkan.`}
      confirmLabel="Buang"
      variant="destructive"
      onConfirm={() => {
        void run(
          () => unwrap(removeEventAction(idsOf(removing))),
          "Acara dibuang."
        )
      }}
    />
  )
}

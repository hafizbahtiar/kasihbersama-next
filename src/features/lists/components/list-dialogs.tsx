"use client"

import { useState } from "react"

import type { Circle } from "@/features/circles/types/circle"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { ChoiceField } from "@/shared/components/form/choice-field"
import { TextField } from "@/shared/components/form/text-field"
import { unwrap } from "@/shared/lib/action-result"

import { createListAction, renameListAction } from "../actions/list-actions"
import type { FamilyList, ListType } from "../types/list"

const ME = "me"

const TitleField = ({ title }: { title?: string }) => (
  <TextField
    label="Nama senarai"
    name="title"
    defaultValue={title}
    placeholder="Contohnya Barang dapur"
    maxLength={100}
    required
  />
)

export function CreateList({
  places,
  onClose,
  onCreated,
}: {
  /** Where this person may add one. Null is only for themself. */
  places: (Circle | null)[]
  onClose: () => void
  onCreated: (listId: string) => void
}) {
  const options = places.map((circle) => ({
    value: circle?.id ?? ME,
    label: circle?.name ?? "Saya sahaja",
  }))
  const [placeId, setPlaceId] = useState(options[0].value)

  return (
    <FormDialog
      title="Senarai baharu"
      description={
        placeId === ME
          ? "Hanya anda boleh melihatnya."
          : "Semua ahli circle boleh melihatnya."
      }
      submitLabel="Cipta"
      errorTitle="Senarai tidak dicipta"
      onClose={onClose}
      onSubmit={async (form) => {
        onCreated(
          await unwrap(
            createListAction(placeId === ME ? null : placeId, {
              title: String(form.get("title")),
              type: String(form.get("type")) as ListType,
            })
          )
        )
      }}
    >
      <TitleField />
      <ChoiceField
        label="Jenis"
        name="type"
        defaultValue="shopping"
        options={[
          { value: "shopping", label: "Beli barang (jumlah dan harga)" },
          { value: "checklist", label: "Senarai semak" },
        ]}
      />
      {options.length > 1 ? (
        <ChoiceField
          label="Siapa boleh melihatnya"
          name="place"
          defaultValue={placeId}
          onChange={setPlaceId}
          options={options}
        />
      ) : null}
    </FormDialog>
  )
}

export function RenameList({
  circleId,
  list,
  onClose,
  onSaved,
}: {
  circleId: string | null
  list: FamilyList
  onClose: () => void
  onSaved: () => void
}) {
  return (
    <FormDialog
      title="Tukar nama senarai"
      description="Isinya tidak berubah."
      submitLabel="Simpan"
      errorTitle="Tidak disimpan"
      onClose={onClose}
      onSubmit={async (form) => {
        const title = String(form.get("title"))
        await unwrap(renameListAction(circleId, list.id, { title }))
        onSaved()
      }}
    >
      <TitleField title={list.title} />
    </FormDialog>
  )
}

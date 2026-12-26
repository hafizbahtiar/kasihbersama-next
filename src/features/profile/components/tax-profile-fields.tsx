"use client"

import { useState } from "react"

import { ChoiceField } from "@/shared/components/form/choice-field"
import { PhoneField } from "@/shared/components/form/phone-field"
import { TextField } from "@/shared/components/form/text-field"
import { Input } from "@/shared/components/ui/input"

import { ID_LABELS } from "../lib/tax-profile"
import type { SavedAddress } from "../types/profile"
import type { TaxIdType, TaxProfileInput } from "../types/tax-profile"

const NONE = "none"
const TYPES: { value: TaxIdType; label: string }[] = [
  { value: "NRIC", label: "Peribadi, dengan MyKad, MyPR atau MyKAS" },
  { value: "PASSPORT", label: "Peribadi, dengan pasport" },
  { value: "ARMY", label: "Peribadi, dengan kad tentera" },
  { value: "BRN", label: "Perniagaan, dengan atau tanpa nombor SSM" },
]

export function TaxProfileFields({
  profile,
  addresses,
  canChangeType,
}: {
  profile: Partial<TaxProfileInput>
  addresses: SavedAddress[]
  /** False on the page of a business, which has to stay one. */
  canChangeType: boolean
}) {
  const [idType, setIdType] = useState<TaxIdType>(profile.idType ?? "NRIC")
  const isBusiness = idType === "BRN"

  return (
    <>
      {canChangeType ? (
        <ChoiceField
          label="Jenis"
          name="idType"
          defaultValue={idType}
          options={TYPES}
          onChange={(type) => setIdType(type as TaxIdType)}
        />
      ) : (
        <Input type="hidden" name="idType" value={idType} />
      )}
      <TextField
        label={isBusiness ? "Nama perniagaan" : "Nama penuh"}
        name="name"
        description={
          isBusiness
            ? "Seperti yang didaftarkan dengan SSM, jika sudah didaftarkan."
            : "Seperti pada kad pengenalan atau pasport."
        }
        defaultValue={profile.name}
        maxLength={300}
        required
      />
      <TextField
        label={ID_LABELS[idType]}
        name="idNumber"
        defaultValue={profile.idNumber}
        placeholder={isBusiness ? "202001234567" : undefined}
        description={
          isBusiness
            ? "Boleh diisi kemudian. Nombor ini dan TIN diperlukan untuk e-Invois."
            : "Isi nombor ini, TIN, atau kedua-duanya."
        }
        maxLength={25}
      />
      <TextField
        label="TIN"
        name="tin"
        description="Nombor cukai. Lihat di MyTax atau pada surat LHDN."
        defaultValue={profile.tin}
        placeholder={isBusiness ? "C2584563200" : "IG115002000"}
        maxLength={20}
      />
      {isBusiness ? (
        <TextField
          label="No. SST (pilihan)"
          name="sstNo"
          defaultValue={profile.sstNo}
          maxLength={40}
        />
      ) : null}
      <ChoiceField
        label="Alamat (penjual memerlukannya)"
        name="addressId"
        defaultValue={profile.addressId || NONE}
        options={[
          {
            value: NONE,
            label: addresses.length
              ? "Tidak dinyatakan"
              : "Tambah dahulu di Profil saya, Alamat",
          },
          ...addresses.map(({ id, label }) => ({ value: id, label })),
        ]}
      />
      <PhoneField
        label="Telefon (penjual memerlukannya)"
        defaultValue={profile.phone}
      />
      <TextField
        label="E-mel (pilihan)"
        name="email"
        type="email"
        description="Penjual menghantar e-Invois ke sini."
        defaultValue={profile.email}
        maxLength={254}
      />
    </>
  )
}

export function readTaxProfileFields(form: FormData): TaxProfileInput {
  const text = (name: keyof TaxProfileInput) => String(form.get(name) ?? "")
  return {
    idType: text("idType") as TaxIdType,
    name: text("name"),
    idNumber: text("idNumber"),
    tin: text("tin"),
    sstNo: text("sstNo"),
    email: text("email"),
    phone: text("phone"),
    addressId: text("addressId") === NONE ? "" : text("addressId"),
  }
}

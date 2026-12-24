"use client"

import { startTransition, useEffect, useState } from "react"

import { listVehicleChoicesAction } from "@/features/system/actions/system-actions"
import type { BrandChoice } from "@/features/system/types/system"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { ComboField } from "@/shared/components/form/combo-field"
import { ChoiceField } from "@/shared/components/form/choice-field"
import { DateField } from "@/shared/components/form/date-field"
import { TextField } from "@/shared/components/form/text-field"
import {
  FieldDescription,
  FieldLegend,
  FieldSet,
} from "@/shared/components/ui/field"
import { unwrap } from "@/shared/lib/action-result"

import {
  FUEL_LABELS,
  TRANSMISSION_LABELS,
  VEHICLE_KIND_LABELS,
} from "../lib/labels"
import { brandTypeOf } from "../lib/brand-type"
import { formatPlate } from "../lib/plate"
import type { Vehicle, VehicleForm, VehicleKind } from "../types/vehicle"

const NONE = "none"
const toOptions = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }))
const orNone = (labels: Record<string, string>) => [
  { value: NONE, label: "Tidak diisi" },
  ...toOptions(labels),
]

/** Mount it only while open. */
export function VehicleDialog({
  vehicle,
  onClose,
  onSave,
}: {
  vehicle?: Vehicle
  onClose: () => void
  onSave: (form: VehicleForm) => Promise<void>
}) {
  const [kind, setKind] = useState<VehicleKind>(vehicle?.kind ?? "car")
  const [brand, setBrand] = useState(vehicle?.brand ?? "")
  const [model, setModel] = useState(vehicle?.model ?? "")
  const [choices, setChoices] = useState<BrandChoice[]>([])
  const type = brandTypeOf(kind)
  const brands = choices.filter((choice) => choice.type === type)
  const listedBrand = findNamed(brands, brand)
  const models = listedBrand?.models ?? []
  const listedModel = findNamed(models, model)

  useEffect(() => {
    // Without the lists, every name can still be typed.
    unwrap(listVehicleChoicesAction()).then(
      // Hundreds of names: they must not hold up the opening animation.
      (choices) => startTransition(() => setChoices(choices)),
      () => undefined
    )
  }, [])

  return (
    <FormDialog
      sheet={SHEET}
      title={vehicle ? "Sunting kenderaan" : "Tambah kenderaan"}
      description={
        vehicle
          ? "Circle yang anda kongsi melihat perubahan ini."
          : "Hanya nama, nombor plat dan jenis wajib diisi."
      }
      submitLabel={vehicle ? "Simpan" : "Tambah"}
      errorTitle={vehicle ? "Tidak disimpan" : "Tidak ditambah"}
      onClose={onClose}
      onSubmit={(form) => onSave(readVehicleFields(form))}
    >
      <TextField
        label="Nama kenderaan"
        name="name"
        defaultValue={vehicle?.name}
        placeholder="Kereta mak"
        maxLength={80}
        autoFocus
        required
      />
      <div className={GRID}>
        <TextField
          label="Nombor plat"
          name="plate"
          defaultValue={vehicle?.plate}
          placeholder="WXY 1234"
          onBlur={(event) => {
            event.target.value = formatPlate(event.target.value)
          }}
          maxLength={15}
          required
        />
        <ChoiceField
          label="Jenis"
          name="kind"
          defaultValue={kind}
          onChange={(value) => setKind(value as VehicleKind)}
          options={toOptions(VEHICLE_KIND_LABELS)}
        />
      </div>
      <FieldSet>
        <FieldLegend variant="label">Butiran</FieldLegend>
        <div className={GRID}>
          <ComboField
            key={type}
            label="Jenama"
            name="brand"
            options={brands.map(({ name }) => name)}
            defaultValue={brand}
            onChange={(text) => {
              setBrand(text)
              // Another brand starts with an empty model.
              if (findNamed(brands, text) !== listedBrand) {
                setModel("")
              }
            }}
            placeholder="Pilih atau taip"
            maxLength={40}
          />
          <ComboField
            key={`model of ${listedBrand?.name}`}
            label="Model"
            name="model"
            options={models.map(({ name }) => name)}
            defaultValue={model}
            onChange={setModel}
            placeholder="Pilih atau taip"
            maxLength={60}
          />
          <ComboField
            key={`variant of ${listedBrand?.name} ${listedModel?.name}`}
            label="Varian"
            name="variant"
            options={listedModel?.variants ?? []}
            defaultValue={
              model === (vehicle?.model ?? "") ? (vehicle?.variant ?? "") : ""
            }
            placeholder="1.5 AV"
            maxLength={60}
          />
          <TextField
            label="Tahun dibuat"
            name="year"
            inputMode="numeric"
            defaultValue={vehicle?.year?.toString()}
            placeholder="2019"
            maxLength={4}
          />
          <TextField
            label="Warna"
            name="color"
            defaultValue={vehicle?.color ?? undefined}
            placeholder="Putih"
            maxLength={30}
          />
          <ChoiceField
            label="Bahan api"
            name="fuel"
            defaultValue={vehicle?.fuel ?? NONE}
            options={orNone(FUEL_LABELS)}
          />
          <ChoiceField
            label="Transmisi"
            name="transmission"
            defaultValue={vehicle?.transmission ?? NONE}
            options={orNone(TRANSMISSION_LABELS)}
          />
          <TextField
            label="Kapasiti enjin, cc"
            name="engineCc"
            inputMode="numeric"
            defaultValue={vehicle?.engineCc?.toString()}
            placeholder="1329"
            maxLength={5}
          />
        </div>
      </FieldSet>
      <FieldSet>
        <FieldLegend variant="label">Sah hingga</FieldLegend>
        <div className={GRID}>
          <DateField
            label="Cukai jalan"
            name="roadTaxOn"
            defaultValue={vehicle?.roadTaxOn}
          />
          <DateField
            label="Insurans"
            name="insuranceOn"
            defaultValue={vehicle?.insuranceOn}
          />
        </div>
      </FieldSet>
      <FieldSet>
        <FieldLegend variant="label">
          Pada geran, hanya anda melihatnya
        </FieldLegend>
        <FieldDescription>
          Dengan nombor casis, kami boleh memberitahu anda jika akaun lain
          mendaftarkan nombor yang sama untuk kenderaan yang berbeza.
        </FieldDescription>
        <div className={GRID}>
          <TextField
            label="Nombor casis"
            name="chassisNumber"
            defaultValue={vehicle?.chassisNumber ?? undefined}
            maxLength={40}
          />
          <TextField
            label="Nombor enjin"
            name="engineNumber"
            defaultValue={vehicle?.engineNumber ?? undefined}
            maxLength={40}
          />
        </div>
      </FieldSet>
    </FormDialog>
  )
}

const findNamed = <T extends { name: string }>(items: T[], name: string) =>
  items.find((item) => item.name.toLowerCase() === name.trim().toLowerCase())

/** More columns as the sheet is dragged wider. */
const GRID = "grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-4"
const SHEET = { id: "vehicle", width: 560, min: 420, max: 960 }

function readVehicleFields(form: FormData): VehicleForm {
  const text = (name: keyof VehicleForm) => String(form.get(name))
  const choice = (name: keyof VehicleForm) =>
    text(name) === NONE ? "" : text(name)
  return {
    name: text("name"),
    plate: text("plate"),
    kind: text("kind"),
    brand: text("brand"),
    model: text("model"),
    variant: text("variant"),
    year: text("year"),
    color: text("color"),
    fuel: choice("fuel"),
    transmission: choice("transmission"),
    engineCc: text("engineCc"),
    roadTaxOn: text("roadTaxOn"),
    insuranceOn: text("insuranceOn"),
    chassisNumber: text("chassisNumber"),
    engineNumber: text("engineNumber"),
  }
}

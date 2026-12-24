"use client"

import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { ChoiceField } from "@/shared/components/form/choice-field"
import { DateField } from "@/shared/components/form/date-field"
import { TextField } from "@/shared/components/form/text-field"
import { FieldLegend, FieldSet } from "@/shared/components/ui/field"

import {
  FUEL_LABELS,
  TRANSMISSION_LABELS,
  VEHICLE_KIND_LABELS,
} from "../lib/labels"
import type { Vehicle, VehicleForm } from "../types/vehicle"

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
  return (
    <FormDialog
      isLong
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
          maxLength={15}
          required
        />
        <ChoiceField
          label="Jenis"
          name="kind"
          defaultValue={vehicle?.kind ?? "car"}
          options={toOptions(VEHICLE_KIND_LABELS)}
        />
      </div>
      <FieldSet>
        <FieldLegend variant="label">Butiran</FieldLegend>
        <div className={GRID}>
          <TextField
            label="Jenama"
            name="brand"
            defaultValue={vehicle?.brand ?? undefined}
            placeholder="Perodua"
            maxLength={40}
          />
          <TextField
            label="Model"
            name="model"
            defaultValue={vehicle?.model ?? undefined}
            placeholder="Myvi 1.3 G"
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

const GRID = "grid gap-4 sm:grid-cols-2"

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

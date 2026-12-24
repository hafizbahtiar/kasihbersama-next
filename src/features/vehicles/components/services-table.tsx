"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { PencilIcon, Trash2Icon, WrenchIcon } from "lucide-react"

import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import { TableActions } from "@/shared/components/data-table/table-actions"
import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { ChoiceField } from "@/shared/components/form/choice-field"
import { DateField } from "@/shared/components/form/date-field"
import { TextField } from "@/shared/components/form/text-field"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"
import { formatDay, inMalaysia } from "@/shared/lib/format-date"

import {
  addServiceAction,
  editServiceAction,
  removeServiceAction,
} from "../actions/vehicle-actions"
import { SERVICE_KIND_LABELS } from "../lib/labels"
import type { VehicleService, VehicleServiceForm } from "../types/vehicle"

const helper = createDataTableColumnHelper<VehicleService>()
const NUMBER = new Intl.NumberFormat("ms-MY")
const MONEY = new Intl.NumberFormat("ms-MY", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const km = (value: number) => `${NUMBER.format(value)} km`

const KINDS = Object.entries(SERVICE_KIND_LABELS).map(([value, label]) => ({
  value,
  label,
}))
const SHEET = { id: "vehicle-service", width: 460, min: 380, max: 720 }
const KIND_FILTER = { columnId: "kind", label: "Kerja", options: KINDS }

type Dialog =
  { kind: "add" } | { kind: "edit" | "remove"; service: VehicleService }

export function ServicesTable({
  vehicleId,
  services,
  isOwner,
}: {
  vehicleId: string
  services: VehicleService[]
  isOwner: boolean
}) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [dialog, setDialog] = useState<Dialog>()
  const close = () => setDialog(undefined)
  const editing = dialog?.kind === "edit" ? dialog.service : undefined
  const removing = dialog?.kind === "remove" ? dialog.service : undefined

  const columns = helper.columns([
    helper.accessor("servicedOn", {
      header: "Tarikh",
      cell: ({ row: { original: service } }) => (
        <div>
          <p>{formatDay(service.servicedOn)}</p>
          {service.mileageKm === null ? null : (
            <p className="text-muted-foreground">{km(service.mileageKm)}</p>
          )}
        </div>
      ),
    }),
    helper.accessor("kind", {
      header: "Kerja",
      filterFn: "equalsString",
      cell: ({ getValue }) => SERVICE_KIND_LABELS[getValue()],
    }),
    helper.accessor(({ workshop, note }) => `${workshop ?? ""} ${note ?? ""}`, {
      id: "workshop",
      header: "Bengkel",
      cell: ({ row: { original: service } }) => (
        <div className="max-w-80 min-w-36 whitespace-normal">
          <p className="wrap-break-word">{service.workshop ?? "-"}</p>
          {service.note ? (
            <p className="wrap-break-word text-muted-foreground">
              {service.note}
            </p>
          ) : null}
        </div>
      ),
    }),
    helper.accessor("costSen", {
      header: "Kos",
      cell: ({ getValue }) => {
        const sen = getValue()
        return sen === null ? "-" : `RM ${MONEY.format(sen / 100)}`
      },
    }),
    helper.accessor("nextOn", {
      header: "Seterusnya",
      cell: ({ row: { original: service } }) => (
        <div>
          <p>{service.nextOn ? formatDay(service.nextOn) : "-"}</p>
          {service.nextMileageKm === null ? null : (
            <p className="text-muted-foreground">{km(service.nextMileageKm)}</p>
          )}
        </div>
      ),
    }),
    ...(isOwner
      ? [
          helper.display({
            id: "action",
            header: () => <span className="flex justify-end">Tindakan</span>,
            enableSorting: false,
            cell: ({ row: { original: service } }) => (
              <TableActions
                about={formatDay(service.servicedOn)}
                actions={[
                  {
                    label: "Sunting",
                    icon: PencilIcon,
                    isDisabled: isBusy,
                    onPress: () => setDialog({ kind: "edit", service }),
                  },
                  {
                    label: "Buang",
                    icon: Trash2Icon,
                    tone: "danger",
                    isDisabled: isBusy,
                    onPress: () => setDialog({ kind: "remove", service }),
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
        data={services}
        getRowId={(service) => service.id}
        detailTitle={(service) => SERVICE_KIND_LABELS[service.kind]}
        pageSize={10}
        searchable={false}
        filter={KIND_FILTER}
        onAdd={isOwner ? () => setDialog({ kind: "add" }) : undefined}
        addLabel="Tambah servis"
        showColumnToggle={false}
        emptyIcon={<WrenchIcon />}
        emptyTitle="Belum ada rekod servis"
        emptyDescription="Servis terakhir dan tarikh seterusnya dikira daripada rekod di sini."
      />
      <DialogPresence>
        {dialog?.kind === "add" || editing ? (
          <FormDialog
            sheet={SHEET}
            title={editing ? "Sunting servis" : "Tambah servis"}
            description="Hanya kerja dan tarikh wajib diisi."
            submitLabel={editing ? "Simpan" : "Tambah"}
            errorTitle={editing ? "Tidak disimpan" : "Tidak ditambah"}
            onClose={close}
            onSubmit={async (form) => {
              const input = readServiceFields(form)
              await unwrap(
                editing
                  ? editServiceAction(vehicleId, editing.id, input)
                  : addServiceAction(vehicleId, input)
              )
              close()
              router.refresh()
            }}
          >
            <ServiceFields service={editing} />
          </FormDialog>
        ) : null}
      </DialogPresence>
      <ConfirmDialog
        isOpen={removing !== undefined}
        onOpenChange={close}
        title="Buang rekod servis?"
        description="Rekod ini tidak boleh dipulihkan."
        confirmLabel="Buang"
        variant="destructive"
        onConfirm={() => {
          if (removing) {
            void run(
              () => unwrap(removeServiceAction(vehicleId, removing.id)),
              "Rekod servis dibuang."
            )
          }
        }}
      />
    </>
  )
}

function ServiceFields({ service }: { service?: VehicleService }) {
  const today = inMalaysia(new Date()).day

  return (
    <>
      <ChoiceField
        label="Kerja"
        name="kind"
        defaultValue={service?.kind ?? "routine"}
        options={KINDS}
      />
      <DateField
        label="Tarikh servis"
        name="servicedOn"
        defaultValue={service?.servicedOn ?? today}
        max={today}
        required
      />
      <TextField
        label="Bacaan odometer, km (pilihan)"
        name="mileage"
        inputMode="numeric"
        defaultValue={service?.mileageKm?.toString()}
        maxLength={7}
      />
      <TextField
        label="Bengkel (pilihan)"
        name="workshop"
        defaultValue={service?.workshop ?? undefined}
        maxLength={120}
      />
      <TextField
        label="Kos, RM (pilihan)"
        name="cost"
        inputMode="decimal"
        defaultValue={
          service?.costSen == null
            ? undefined
            : (service.costSen / 100).toFixed(2)
        }
        maxLength={9}
      />
      <TextField
        label="Nota (pilihan)"
        name="note"
        defaultValue={service?.note ?? undefined}
        placeholder="Tukar minyak hitam dan penapis"
        maxLength={500}
      />
      <DateField
        label="Servis seterusnya pada (pilihan)"
        name="nextOn"
        defaultValue={service?.nextOn}
      />
      <TextField
        label="Atau pada bacaan, km (pilihan)"
        name="nextMileage"
        inputMode="numeric"
        defaultValue={service?.nextMileageKm?.toString()}
        maxLength={7}
      />
    </>
  )
}

function readServiceFields(form: FormData): VehicleServiceForm {
  const text = (name: keyof VehicleServiceForm) => String(form.get(name))
  return {
    kind: text("kind"),
    servicedOn: text("servicedOn"),
    mileage: text("mileage"),
    workshop: text("workshop"),
    cost: text("cost"),
    note: text("note"),
    nextOn: text("nextOn"),
    nextMileage: text("nextMileage"),
  }
}

"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { CarIcon } from "lucide-react"

import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { CellText } from "@/shared/components/data-table/cell-text"
import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import { TableActions } from "@/shared/components/data-table/table-actions"
import { LinkButton } from "@/shared/components/ui/button"
import { unwrap } from "@/shared/lib/action-result"
import { formatDay } from "@/shared/lib/format-date"

import { addVehicleAction } from "../actions/vehicle-actions"
import { VEHICLE_KIND_LABELS } from "../lib/labels"
import type { ListedVehicle } from "../types/vehicle"
import { VehicleDialog } from "./vehicle-dialog"
import { VEHICLE_STATUS, VehicleStatusChip } from "./vehicle-status-chip"

const STATUS_FILTER = {
  columnId: "status",
  label: "Status",
  options: Object.entries(VEHICLE_STATUS).map(([value, { label }]) => ({
    value,
    label,
  })),
}

const helper = createDataTableColumnHelper<ListedVehicle>()
/** Such as "Perodua Myvi putih", or only "Kereta". */
const describe = ({
  kind,
  brand,
  model,
  color,
}: Pick<ListedVehicle, "kind" | "brand" | "model" | "color">) =>
  [brand || model ? null : VEHICLE_KIND_LABELS[kind], brand, model]
    .concat(color?.toLowerCase() ?? null)
    .filter(Boolean)
    .join(" ")
const dayOrDash = (day: string | null) => (day ? formatDay(day) : "-")

/** Someone's own vehicles, or with `isCircle` those shared with a circle. */
export function VehiclesTable({
  vehicles,
  isCircle = false,
}: {
  vehicles: ListedVehicle[]
  isCircle?: boolean
}) {
  const router = useRouter()
  const [isAdding, setIsAdding] = useState(false)

  const columns = helper.columns([
    // One column, so the status fits on a phone. The search finds both.
    helper.accessor(
      ({ name, plate, ...vehicle }) => `${name} ${plate} ${describe(vehicle)}`,
      {
        id: "name",
        header: "Kenderaan",
        cell: ({ row: { original: vehicle } }) => (
          <div>
            <CellText>{vehicle.name}</CellText>
            <p className="text-muted-foreground">{vehicle.plate}</p>
            <div className="text-muted-foreground">
              <CellText>{describe(vehicle)}</CellText>
            </div>
          </div>
        ),
      }
    ),
    helper.accessor("status", {
      header: "Status",
      filterFn: "equalsString",
      cell: ({ getValue }) => <VehicleStatusChip status={getValue()} />,
    }),
    ...(isCircle
      ? [
          helper.accessor("ownerName", {
            header: "Pemilik",
            cell: ({ getValue }) => <CellText>{getValue()}</CellText>,
          }),
        ]
      : []),
    helper.accessor("roadTaxOn", {
      header: "Cukai jalan",
      cell: ({ getValue }) => dayOrDash(getValue()),
    }),
    helper.accessor("insuranceOn", {
      header: "Insurans",
      cell: ({ getValue }) => dayOrDash(getValue()),
    }),
    helper.accessor("lastServiceOn", {
      header: "Servis terakhir",
      cell: ({ getValue }) => dayOrDash(getValue()),
    }),
    helper.display({
      id: "action",
      header: () => <span className="flex justify-end">Tindakan</span>,
      enableSorting: false,
      cell: ({ row: { original: vehicle } }) => (
        <TableActions>
          <LinkButton
            href={`/vehicles/${vehicle.id}`}
            variant="outline"
            size="sm"
            className="px-2"
            aria-label={`Buka ${vehicle.name}`}
          >
            Buka
          </LinkButton>
        </TableActions>
      ),
    }),
  ])

  return (
    <>
      <DataTable
        columns={columns}
        data={vehicles}
        getRowId={(vehicle) => vehicle.id}
        pageSize={10}
        searchPlaceholder="Cari kenderaan..."
        filter={STATUS_FILTER}
        onAdd={isCircle ? undefined : () => setIsAdding(true)}
        addLabel="Tambah kenderaan"
        showColumnToggle={false}
        emptyIcon={<CarIcon />}
        emptyTitle={
          isCircle ? "Belum ada kenderaan dikongsi" : "Belum ada kenderaan"
        }
        emptyDescription={
          isCircle
            ? "Setiap ahli menyimpan kenderaan sendiri di Kenderaan saya, dan memilih circle yang boleh melihatnya."
            : "Simpan tarikh cukai jalan, insurans dan sejarah servis di satu tempat."
        }
      />
      <DialogPresence>
        {isAdding ? (
          <VehicleDialog
            onClose={() => setIsAdding(false)}
            onSave={async (form) => {
              const id = await unwrap(addVehicleAction(form))
              // Straight to where they share it and add its services.
              router.push(`/vehicles/${id}`)
            }}
          />
        ) : null}
      </DialogPresence>
    </>
  )
}

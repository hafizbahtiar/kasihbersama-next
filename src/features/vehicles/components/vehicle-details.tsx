"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import { Button } from "@/shared/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"
import { formatDay } from "@/shared/lib/format-date"

import {
  editVehicleAction,
  removeVehicleAction,
} from "../actions/vehicle-actions"
import {
  FUEL_LABELS,
  TRANSMISSION_LABELS,
  VEHICLE_KIND_LABELS,
} from "../lib/labels"
import type { ListedVehicle } from "../types/vehicle"
import { VehicleDialog } from "./vehicle-dialog"

export function VehicleDetails({
  vehicle,
  isOwner,
}: {
  vehicle: ListedVehicle
  isOwner: boolean
}) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [dialog, setDialog] = useState<"edit" | "remove">()
  const close = () => setDialog(undefined)
  // Papers always show, so a missing date is noticed. The rest only if known.
  const facts = [
    { label: "Nombor plat", value: vehicle.plate },
    { label: "Jenis", value: VEHICLE_KIND_LABELS[vehicle.kind] },
    {
      label: "Jenama dan model",
      value: [vehicle.brand, vehicle.model, vehicle.variant]
        .filter(Boolean)
        .join(" "),
    },
    { label: "Tahun dibuat", value: vehicle.year },
    { label: "Warna", value: vehicle.color },
    { label: "Bahan api", value: vehicle.fuel && FUEL_LABELS[vehicle.fuel] },
    {
      label: "Transmisi",
      value: vehicle.transmission && TRANSMISSION_LABELS[vehicle.transmission],
    },
    {
      label: "Kapasiti enjin",
      value: vehicle.engineCc && `${vehicle.engineCc} cc`,
    },
    {
      label: "Cukai jalan sah hingga",
      value: vehicle.roadTaxOn ? formatDay(vehicle.roadTaxOn) : "Belum diisi",
    },
    {
      label: "Insurans sah hingga",
      value: vehicle.insuranceOn
        ? formatDay(vehicle.insuranceOn)
        : "Belum diisi",
    },
    { label: "Nombor casis", value: vehicle.chassisNumber },
    { label: "Nombor enjin", value: vehicle.engineNumber },
    { label: "Pemilik", value: isOwner ? null : vehicle.ownerName },
  ].filter(({ value }) => value)

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Maklumat</CardTitle>
          {isOwner ? (
            <CardAction className="flex gap-2">
              <Button variant="outline" onPress={() => setDialog("edit")}>
                Sunting
              </Button>
              <Button
                variant="destructive"
                isDisabled={isBusy}
                onPress={() => setDialog("remove")}
              >
                Padam
              </Button>
            </CardAction>
          ) : null}
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4">
            {facts.map(({ label, value }) => (
              <div key={label} className="min-w-0">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-medium wrap-break-word">{value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
      <DialogPresence>
        {dialog === "edit" ? (
          <VehicleDialog
            vehicle={vehicle}
            onClose={close}
            onSave={async (form) => {
              await unwrap(editVehicleAction(vehicle.id, form))
              close()
              router.refresh()
            }}
          />
        ) : null}
      </DialogPresence>
      <ConfirmDialog
        isOpen={dialog === "remove"}
        onOpenChange={close}
        title={`Padam ${vehicle.name}?`}
        description="Maklumat dan semua rekod servisnya dipadam untuk anda dan setiap circle, dan tidak boleh dipulihkan."
        confirmLabel="Padam"
        variant="destructive"
        onConfirm={() =>
          void run(
            () => unwrap(removeVehicleAction(vehicle.id)),
            "Kenderaan dipadam.",
            "/vehicles"
          )
        }
      />
    </>
  )
}

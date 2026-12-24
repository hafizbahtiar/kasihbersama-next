import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { requireUser } from "@/features/auth/services/session"
import { ServicesTable } from "@/features/vehicles/components/services-table"
import { ConflictNotice } from "@/features/vehicles/components/conflict-notice"
import { VehicleDetails } from "@/features/vehicles/components/vehicle-details"
import { VehicleSharing } from "@/features/vehicles/components/vehicle-sharing"
import { VehicleStatusChip } from "@/features/vehicles/components/vehicle-status-chip"
import { getVehicleService } from "@/features/vehicles/services"
import { SettingsTabs } from "@/shared/components/layout/settings-tabs"
import { BackButton } from "@/shared/components/navigation/back-button"

// Not its name or plate: a tab title is easily seen by others.
export const metadata: Metadata = { title: "Kenderaan" }

export default async function VehiclePage({
  params,
}: PageProps<"/vehicles/[vehicleId]">) {
  const { vehicleId } = await params
  const user = await requireUser(`/vehicles/${encodeURIComponent(vehicleId)}`)
  const service = getVehicleService()
  const opened = await service.open(user, vehicleId)
  if (!opened) {
    notFound()
  }
  const { vehicle, isOwner, services, hasConflict } = opened

  return (
    <>
      <BackButton href="/vehicles" />
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="min-w-0 font-heading text-2xl font-semibold tracking-tight">
          {vehicle.name}
        </h1>
        <VehicleStatusChip status={vehicle.status} />
      </div>
      {hasConflict ? <ConflictNotice /> : null}
      <SettingsTabs
        label="Bahagian kenderaan"
        tabs={[
          {
            id: "info",
            title: "Maklumat",
            content: <VehicleDetails vehicle={vehicle} isOwner={isOwner} />,
          },
          {
            id: "services",
            title: "Servis",
            content: services ? (
              <ServicesTable
                vehicleId={vehicle.id}
                services={services}
                isOwner={isOwner}
              />
            ) : (
              <p className="text-muted-foreground">
                Pemilik tidak mengongsi rekod servis kenderaan ini.
              </p>
            ),
          },
          ...(isOwner
            ? [
                {
                  id: "sharing",
                  title: "Perkongsian",
                  content: (
                    <VehicleSharing
                      vehicleId={vehicle.id}
                      shares={await service.listShares(user, vehicle.id)}
                    />
                  ),
                },
              ]
            : []),
        ]}
      />
    </>
  )
}

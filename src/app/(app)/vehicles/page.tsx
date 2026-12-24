import type { Metadata } from "next"

import { requireUser } from "@/features/auth/services/session"
import { VehiclesTable } from "@/features/vehicles/components/vehicles-table"
import { getVehicleService } from "@/features/vehicles/services"

export const metadata: Metadata = { title: "Kenderaan saya" }

export default async function VehiclesPage() {
  const user = await requireUser("/vehicles")
  const vehicles = await getVehicleService().listOwn(user)

  return (
    <>
      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Kenderaan saya
        </h1>
        <p className="text-muted-foreground">
          Hanya anda melihatnya, kecuali circle yang anda pilih.
        </p>
      </div>
      <VehiclesTable vehicles={vehicles} />
    </>
  )
}

import type { Metadata } from "next"

import { SectionHeading } from "@/features/circles/components/section-heading"
import { openSection } from "@/features/circles/services/open-section"
import { VehiclesTable } from "@/features/vehicles/components/vehicles-table"
import { getVehicleService } from "@/features/vehicles/services"
import { TextLink } from "@/shared/components/navigation/text-link"

// Not the circle's name: a tab title is easily seen by others.
export const metadata: Metadata = { title: "Kenderaan" }

export default async function CircleVehiclesPage({
  params,
}: PageProps<"/circles/[circleId]/vehicles">) {
  const { circleId } = await params
  const { user, circle } = await openSection(circleId, "vehicles")
  const vehicles = await getVehicleService().listShared(user, circleId)
  return (
    <>
      <SectionHeading circle={circle} slug="vehicles" />
      <p>
        Untuk mengongsi kenderaan anda di sini, buka{" "}
        <TextLink href="/vehicles">Kenderaan saya</TextLink>.
      </p>
      <VehiclesTable vehicles={vehicles} isCircle />
    </>
  )
}

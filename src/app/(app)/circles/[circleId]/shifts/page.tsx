import type { Metadata } from "next"

import { SectionHeading } from "@/features/circles/components/section-heading"
import { openSection } from "@/features/circles/services/open-section"
import { getPersonService } from "@/features/persons/services"
import { ShiftsTable } from "@/features/shifts/components/shifts-table"
import { getShiftService } from "@/features/shifts/services"

// Not the circle's name: a tab title is easily seen by others.
export const metadata: Metadata = { title: "Giliran" }

export default async function ShiftsPage({
  params,
}: PageProps<"/circles/[circleId]/shifts">) {
  const { circleId } = await params
  const { user, circle, members } = await openSection(circleId, "shifts")
  const [shifts, persons] = await Promise.all([
    getShiftService().list(user, circleId),
    getPersonService().list(user, circleId),
  ])
  return (
    <>
      <SectionHeading circle={circle} slug="shifts" />
      <ShiftsTable
        circle={circle}
        shifts={shifts}
        persons={persons}
        members={members}
        userId={user.id}
      />
    </>
  )
}

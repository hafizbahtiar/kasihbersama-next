import type { Metadata } from "next"

import { SectionHeading } from "@/features/circles/components/section-heading"
import { openSection } from "@/features/circles/services/open-section"
import { PersonsTable } from "@/features/persons/components/persons-table"
import { getPersonService } from "@/features/persons/services"

// Not the circle's name: a tab title is easily seen by others.
export const metadata: Metadata = { title: "Profil keluarga" }

export default async function PersonsPage({
  params,
}: PageProps<"/circles/[circleId]/persons">) {
  const { circleId } = await params
  const { user, circle, members } = await openSection(circleId, "persons")
  const persons = await getPersonService().list(user, circleId)
  return (
    <>
      <SectionHeading circle={circle} slug="persons" />
      <PersonsTable circle={circle} persons={persons} members={members} />
    </>
  )
}

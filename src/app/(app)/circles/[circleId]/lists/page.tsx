import type { Metadata } from "next"

import { SectionHeading } from "@/features/circles/components/section-heading"
import { openSection } from "@/features/circles/services/open-section"
import { ListsBoard } from "@/features/lists/components/lists-board"
import { getListService } from "@/features/lists/services"

// Not the circle's name: a tab title is easily seen by others.
export const metadata: Metadata = { title: "Senarai" }

export default async function ListsPage({
  params,
}: PageProps<"/circles/[circleId]/lists">) {
  const { circleId } = await params
  const { user, circle } = await openSection(circleId, "lists")
  const lists = await getListService().list(user, circleId)
  return (
    <div className="group/page space-y-6">
      {/* On a phone, an open list needs the room. */}
      <div className="space-y-6 max-sm:group-has-data-list-open/page:hidden">
        <SectionHeading circle={circle} slug="lists" />
      </div>
      <ListsBoard places={[{ circle, lists }]} user={user} />
    </div>
  )
}

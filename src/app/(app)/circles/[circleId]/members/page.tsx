import type { Metadata } from "next"

import { getSecondStepService } from "@/features/auth/services"
import { MembersTable } from "@/features/circles/components/members-table"
import { SectionHeading } from "@/features/circles/components/section-heading"
import { openSection } from "@/features/circles/services/open-section"
import { getProfileService } from "@/features/profile/services"

// Not the circle's name: a tab title is easily seen by others.
export const metadata: Metadata = { title: "Ahli" }

export default async function MembersPage({
  params,
}: PageProps<"/circles/[circleId]/members">) {
  const { circleId } = await params
  const { user, circle, members } = await openSection(circleId, "members")
  const profiles = await getProfileService().listShared(user, circleId)
  const { apps } = await getSecondStepService().status(user)
  return (
    <>
      <SectionHeading circle={circle} slug="members" />
      <MembersTable
        hasSecondStep={apps.length > 0}
        circle={circle}
        members={members}
        userId={user.id}
        profiles={profiles}
      />
    </>
  )
}

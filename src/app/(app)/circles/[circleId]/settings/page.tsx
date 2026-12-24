import type { Metadata } from "next"

import { CircleSettings } from "@/features/circles/components/circle-settings"
import { SectionHeading } from "@/features/circles/components/section-heading"
import { colorsOf } from "@/features/circles/lib/colors"
import { getCircleService } from "@/features/circles/services"
import { openSection } from "@/features/circles/services/open-section"

// Not the circle's name: a tab title is easily seen by others.
export const metadata: Metadata = { title: "Tetapan" }

export default async function SettingsPage({
  params,
}: PageProps<"/circles/[circleId]/settings">) {
  const { circleId } = await params
  const { user, circle } = await openSection(circleId, "settings")
  const colors = colorsOf(await getCircleService().listCircles(user))
  return (
    <>
      <SectionHeading circle={circle} slug="settings" />
      <CircleSettings circle={circle} color={colors[circle.id]} />
    </>
  )
}

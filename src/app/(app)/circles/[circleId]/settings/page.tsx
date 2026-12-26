import type { Metadata } from "next"

import { getSecondStepService } from "@/features/auth/services"
import { CircleSettings } from "@/features/circles/components/circle-settings"
import { SectionHeading } from "@/features/circles/components/section-heading"
import { colorsOf } from "@/features/circles/lib/colors"
import { getCircleService } from "@/features/circles/services"
import { openSection } from "@/features/circles/services/open-section"
import { CIRCLE_ICON } from "@/shared/lib/icons"

// Not the circle's name: a tab title is easily seen by others.
export const metadata: Metadata = { title: "Tetapan" }

export default async function SettingsPage({
  params,
}: PageProps<"/circles/[circleId]/settings">) {
  const { circleId } = await params
  const { user, circle } = await openSection(circleId, "settings")
  const circles = await getCircleService().listCircles(user)
  const icon = circles.find(({ id }) => id === circle.id)?.icon
  const { apps } = await getSecondStepService().status(user)
  return (
    <>
      <SectionHeading circle={circle} slug="settings" />
      <CircleSettings
        hasSecondStep={apps.length > 0}
        circle={circle}
        color={colorsOf(circles)[circle.id]}
        icon={icon ?? CIRCLE_ICON}
      />
    </>
  )
}

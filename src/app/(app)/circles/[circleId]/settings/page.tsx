import type { Metadata } from "next"

import { CircleSettings } from "@/features/circles/components/circle-settings"
import { SectionHeading } from "@/features/circles/components/section-heading"
import { openSection } from "@/features/circles/services/open-section"

// Not the circle's name: a tab title is easily seen by others.
export const metadata: Metadata = { title: "Tetapan" }

export default async function SettingsPage({
  params,
}: PageProps<"/circles/[circleId]/settings">) {
  const { circleId } = await params
  const { circle } = await openSection(circleId, "settings")
  return (
    <>
      <SectionHeading circle={circle} slug="settings" />
      <CircleSettings circle={circle} />
    </>
  )
}

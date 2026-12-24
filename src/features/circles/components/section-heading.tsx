import { sectionTitle, type SectionSlug } from "../lib/sections"
import type { Circle } from "../types/circle"

export function SectionHeading({
  circle,
  slug,
}: {
  circle: Circle
  slug: SectionSlug
}) {
  return (
    <div className="space-y-1">
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        {sectionTitle(slug)}
      </h1>
      <p title={circle.name} className="truncate text-muted-foreground">
        {circle.name}
      </p>
    </div>
  )
}

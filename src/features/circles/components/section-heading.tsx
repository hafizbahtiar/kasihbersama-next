import { LinkTabs } from "@/shared/components/navigation/link-tabs"

import { circlePath, pageOf, tabsFor, type SectionSlug } from "../lib/sections"
import type { Circle } from "../types/circle"

export function SectionHeading({
  circle,
  slug,
}: {
  circle: Circle
  slug: SectionSlug
}) {
  const { title } = pageOf(slug)
  const tabs = tabsFor(circle.role, slug)

  return (
    <>
      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          {title}
        </h1>
        <p title={circle.name} className="truncate text-muted-foreground">
          {circle.name}
        </p>
      </div>
      {tabs.length ? (
        <LinkTabs
          label={title}
          tabs={tabs.map((tab) => ({
            href: circlePath(circle.id, tab.slug),
            title: tab.tabTitle ?? tab.title,
            isCurrent: tab.slug === slug,
          }))}
        />
      ) : null}
    </>
  )
}

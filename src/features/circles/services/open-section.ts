import "server-only"

import { notFound } from "next/navigation"

import { requireUser } from "@/features/auth/services/session"

import { circlePath, sectionsFor, type SectionSlug } from "../lib/sections"
import { getCircleService } from "."

/**
 * For every page of a circle: a member, whose role may see this section.
 * Without a section it is the overview, which every member sees.
 */
export async function openSection(circleId: string, slug?: SectionSlug) {
  const user = await requireUser(circlePath(circleId, slug))
  const details = await getCircleService().getCircle(user, circleId)
  if (
    !details ||
    (slug &&
      !sectionsFor(details.circle.role).some(
        (section) => section.slug === slug
      ))
  ) {
    notFound()
  }
  return { user, ...details }
}

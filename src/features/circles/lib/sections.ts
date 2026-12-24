import type { CircleRole } from "../types/circle.ts"
import { managedRoles } from "./permissions.ts"

/** The pages of a circle besides its overview, in the order the sidebar lists them. */
const SECTIONS = [
  { slug: "calendar", title: "Kalendar" },
  { slug: "tasks", title: "Tugasan" },
  { slug: "shifts", title: "Giliran" },
  { slug: "vehicles", title: "Kenderaan" },
  { slug: "persons", title: "Orang dijaga" },
  { slug: "members", title: "Ahli" },
  { slug: "invitations", title: "Jemputan", isForManagers: true },
  { slug: "history", title: "Sejarah", isForManagers: true },
  { slug: "settings", title: "Tetapan" },
] as const

export type SectionSlug = (typeof SECTIONS)[number]["slug"]

export const sectionsFor = (role: CircleRole) =>
  SECTIONS.filter(
    (section) => !("isForManagers" in section) || managedRoles(role).length > 0
  )

export const sectionTitle = (slug: SectionSlug) =>
  SECTIONS.find((section) => section.slug === slug)!.title

export const OVERVIEW_TITLE = "Ringkasan"

/** Without a section: the overview. */
export const circlePath = (circleId: string, slug?: SectionSlug) =>
  `/circles/${encodeURIComponent(circleId)}${slug ? `/${slug}` : ""}`

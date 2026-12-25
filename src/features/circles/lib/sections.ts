import type { CircleRole } from "../types/circle.ts"
import { managedRoles } from "./permissions.ts"

type Section = {
  slug: string
  title: string
  /** Its name as the first tab, where the page's own title is too wide. */
  tabTitle?: string
  /** The page this one is a tab of. The sidebar lists only that page. */
  tabOf?: string
  isForManagers?: boolean
}

/** The pages of a circle besides its overview, in the order they are listed. */
const SECTIONS = [
  { slug: "tasks", title: "Tugasan" },
  { slug: "payments", title: "Belanja", tabOf: "tasks" },
  { slug: "vehicles", title: "Kenderaan" },
  { slug: "members", title: "Ahli" },
  { slug: "persons", title: "Profil keluarga", tabOf: "members" },
  {
    slug: "invitations",
    title: "Jemputan",
    tabOf: "members",
    isForManagers: true,
  },
  { slug: "settings", title: "Tetapan", tabTitle: "Umum" },
  { slug: "history", title: "Sejarah", tabOf: "settings", isForManagers: true },
] as const satisfies Section[]

export type SectionSlug = (typeof SECTIONS)[number]["slug"]

type CircleSection = Section & { slug: SectionSlug; tabOf?: SectionSlug }

/** Everything this role may open, tabs included. */
export const sectionsFor = (role: CircleRole): CircleSection[] =>
  SECTIONS.filter(
    (section) => !("isForManagers" in section) || managedRoles(role).length > 0
  )

/** What the sidebar lists. */
export const pagesFor = (role: CircleRole) =>
  sectionsFor(role).filter(({ tabOf }) => !tabOf)

/** The page a section is on: itself, unless it is a tab. */
export function pageOf(slug: SectionSlug): CircleSection {
  const all: CircleSection[] = [...SECTIONS]
  const section = all.find((each) => each.slug === slug)!
  return section.tabOf ? pageOf(section.tabOf) : section
}

/** The tabs beside a section, itself included. Empty when it stands alone. */
export function tabsFor(role: CircleRole, slug: SectionSlug) {
  const page = pageOf(slug)
  const tabs = sectionsFor(role).filter(
    (section) => pageOf(section.slug).slug === page.slug
  )
  return tabs.length > 1 ? tabs : []
}

export const OVERVIEW_TITLE = "Ringkasan"

/** Without a section: the overview. */
export const circlePath = (circleId: string, slug?: SectionSlug) =>
  `/circles/${encodeURIComponent(circleId)}${slug ? `/${slug}` : ""}`

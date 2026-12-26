"use client"

import { usePathname } from "next/navigation"

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
} from "@/shared/components/ui/breadcrumb"

import {
  circlePath,
  OVERVIEW_TITLE,
  pageOf,
  sectionsFor,
} from "@/features/circles/lib/sections"

import {
  BUSINESS_PAGES,
  businessPath,
} from "@/features/profile/lib/business-pages"

import type { ShellBusiness, ShellCircle } from "../types/shell"

type Crumb = { title: string; href?: string }

const CATALOG = { title: "Katalog kenderaan", href: "/system/vehicles" }

/**
 * Where a page is, not how the reader got there: only what it belongs to comes
 * before it. The last one is the page itself, so it has no link.
 */
function crumbsFor(
  pathname: string,
  circles: ShellCircle[],
  businesses: ShellBusiness[]
): Crumb[] {
  if (pathname === "/home") {
    return [{ title: "Laman utama" }]
  }
  if (pathname.startsWith("/security")) {
    return [{ title: "Keselamatan" }]
  }
  if (pathname === "/calendar") {
    return [{ title: "Kalendar saya" }]
  }
  if (pathname === "/spending") {
    return [{ title: "Belanja saya" }]
  }
  if (pathname.startsWith("/businesses")) {
    for (const { id, name } of businesses) {
      const page = BUSINESS_PAGES.find(
        ({ slug }) => pathname === businessPath(id, slug)
      )
      if (page) {
        return [{ title: name, href: businessPath(id) }, { title: page.title }]
      }
    }
    return [{ title: "Perniagaan" }]
  }
  if (pathname === "/profile") {
    return [{ title: "Profil saya" }]
  }
  if (pathname.startsWith("/vehicles")) {
    // One vehicle may be someone else's, so it is not under "saya".
    const isList = pathname === "/vehicles"
    return [{ title: isList ? "Kenderaan saya" : "Kenderaan" }]
  }
  if (pathname === "/system/users") {
    return [{ title: "Pengguna" }]
  }
  if (pathname === "/system/circles") {
    return [{ title: "Circle dipadam" }]
  }
  if (pathname === "/system/ai") {
    return [{ title: "Model AI" }]
  }
  if (pathname === "/system/postcodes") {
    return [{ title: "Poskod" }]
  }
  if (pathname.startsWith(CATALOG.href)) {
    // The brand, then the model, are in the address.
    const depth = pathname.split("/").length - CATALOG.href.split("/").length
    return depth === 0
      ? [{ title: CATALOG.title }]
      : [CATALOG, { title: depth === 1 ? "Model" : "Varian" }]
  }
  const circle = circles.find(({ id }) =>
    `${pathname}/`.startsWith(`${circlePath(id)}/`)
  )
  if (circle && pathname === circlePath(circle.id)) {
    return [{ title: circle.name, href: pathname }, { title: OVERVIEW_TITLE }]
  }
  const section =
    circle &&
    sectionsFor(circle.role).find(
      ({ slug }) => pathname === circlePath(circle.id, slug)
    )
  return circle && section
    ? [
        { title: circle.name, href: circlePath(circle.id) },
        { title: pageOf(section.slug).title },
      ]
    : [{ title: "Circle" }]
}

export function AppBreadcrumb({
  circles,
  businesses,
}: {
  circles: ShellCircle[]
  businesses: ShellBusiness[]
}) {
  const crumbs = crumbsFor(usePathname(), circles, businesses)

  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        {crumbs.map(({ title, href }, index) => (
          <BreadcrumbItem
            key={href ?? title}
            // Only the first, a circle's or business's name, can be long.
            className={index === 0 ? "min-w-0" : "shrink-0"}
          >
            {href ? (
              <BreadcrumbLink href={href} className="max-w-64 truncate">
                <span title={title}>{title}</span>
              </BreadcrumbLink>
            ) : (
              <BreadcrumbPage title={title} className="truncate">
                {title}
              </BreadcrumbPage>
            )}
          </BreadcrumbItem>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  )
}

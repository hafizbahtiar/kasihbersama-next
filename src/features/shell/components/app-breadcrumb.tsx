"use client"

import { usePathname } from "next/navigation"

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
} from "@/shared/components/ui/breadcrumb"
import { cn } from "@/shared/lib/utils"

import {
  circlePath,
  pageOf,
  sectionsFor,
} from "@/features/circles/lib/sections"

import type { ShellCircle } from "../types/shell"

type Crumb = { title: string; href?: string }

const CATALOG = { title: "Katalog kenderaan", href: "/system/vehicles" }

/** The last one is the page itself, so it has no link. */
function crumbsFor(pathname: string, circles: ShellCircle[]): Crumb[] {
  const home = { title: "Laman utama", href: "/home" }
  if (pathname === "/home") {
    return [{ title: home.title }]
  }
  if (pathname.startsWith("/security")) {
    return [home, { title: "Keselamatan" }]
  }
  if (pathname === "/calendar") {
    return [home, { title: "Kalendar saya" }]
  }
  if (pathname === "/profile") {
    return [home, { title: "Profil saya" }]
  }
  if (pathname.startsWith("/vehicles")) {
    // One vehicle may be someone else's, so it is not under "saya".
    const isList = pathname === "/vehicles"
    return [home, { title: isList ? "Kenderaan saya" : "Kenderaan" }]
  }
  if (pathname === "/system/postcodes") {
    return [home, { title: "Poskod" }]
  }
  if (pathname.startsWith(CATALOG.href)) {
    // The brand, then the model, are in the address.
    const depth = pathname.split("/").length - CATALOG.href.split("/").length
    return depth === 0
      ? [home, { title: CATALOG.title }]
      : [home, CATALOG, { title: depth === 1 ? "Model" : "Varian" }]
  }
  const circle = circles.find(({ id }) =>
    `${pathname}/`.startsWith(`${circlePath(id)}/`)
  )
  if (circle && pathname === circlePath(circle.id)) {
    return [home, { title: circle.name }]
  }
  const section =
    circle &&
    sectionsFor(circle.role).find(
      ({ slug }) => pathname === circlePath(circle.id, slug)
    )
  return circle && section
    ? [
        home,
        { title: circle.name, href: circlePath(circle.id) },
        { title: pageOf(section.slug).title },
      ]
    : [home, { title: "Circle" }]
}

export function AppBreadcrumb({ circles }: { circles: ShellCircle[] }) {
  const crumbs = crumbsFor(usePathname(), circles)

  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        {crumbs.map(({ title, href }, index) => (
          <BreadcrumbItem
            key={href ?? title}
            className={cn(
              // Only a circle's name can be long.
              index === 1 ? "min-w-0" : "shrink-0",
              // No room for all three on a phone.
              crumbs.length > 2 && index === 0 && "max-sm:hidden"
            )}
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

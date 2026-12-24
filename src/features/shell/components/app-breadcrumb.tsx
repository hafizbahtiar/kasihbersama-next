"use client"

import { usePathname } from "next/navigation"

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
} from "@/shared/components/ui/breadcrumb"

import type { ShellCircle } from "../types/shell"

export function AppBreadcrumb({ circles }: { circles: ShellCircle[] }) {
  const pathname = usePathname()

  if (pathname === "/home") {
    return (
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbPage>Laman utama</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    )
  }

  const circle = circles.find(({ id }) => pathname === `/circles/${id}`)
  const title = pathname.startsWith("/security")
    ? "Keselamatan"
    : (circle?.name ?? "Circle")
  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        <BreadcrumbItem className="shrink-0">
          <BreadcrumbLink href="/home">Laman utama</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbItem className="min-w-0">
          <BreadcrumbPage className="truncate">{title}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}

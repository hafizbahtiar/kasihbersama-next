"use client"

import { DownloadIcon } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu"

/** Downloads a year of one business: what was spent, with the pictures. */
export function YearFileMenu({
  businessId,
  years,
}: {
  businessId: string
  /** Those with anything to download, the newest first. */
  years: string[]
}) {
  return (
    <DropdownMenuTrigger>
      <Button variant="outline" size="sm">
        <DownloadIcon data-icon="inline-start" />
        Fail tahunan
      </Button>
      <DropdownMenu placement="bottom end">
        {years.map((year) => (
          <DropdownMenuItem
            key={year}
            onAction={() =>
              // Not a page, so Next.js must not fetch it as one.
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination
              window.location.assign(
                `/my-data?business=${businessId}&year=${year}`
              )
            }
          >
            Tahun {year}
          </DropdownMenuItem>
        ))}
      </DropdownMenu>
    </DropdownMenuTrigger>
  )
}

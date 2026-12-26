import type { Metadata } from "next"

import { DeletedCirclesTable } from "@/features/system/components/deleted-circles-table"
import { SystemHeading } from "@/features/system/components/system-heading"
import { getDeletedCircleService } from "@/features/system/services"
import { openSystemPage } from "@/features/system/services/open-system-page"

export const metadata: Metadata = { title: "Circle dipadam" }

export default async function DeletedCirclesPage() {
  const user = await openSystemPage("/system/circles")

  return (
    <>
      <SystemHeading
        title="Circle dipadam"
        description="Circle yang ditutup sebelum pemilik boleh memadamnya terus sendiri. Tiada ahli yang boleh membukanya."
      />
      <DeletedCirclesTable rows={await getDeletedCircleService().list(user)} />
    </>
  )
}

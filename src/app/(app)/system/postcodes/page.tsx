import type { Metadata } from "next"

import { PostcodesTable } from "@/features/system/components/postcodes-table"
import { SystemHeading } from "@/features/system/components/system-heading"
import { getPostcodeService } from "@/features/system/services"
import { openSystemPage } from "@/features/system/services/open-system-page"

export const metadata: Metadata = { title: "Poskod" }

export default async function PostcodesPage() {
  const user = await openSystemPage("/system/postcodes")

  return (
    <>
      <SystemHeading
        title="Poskod"
        description="Mengisi bandar dan negeri dalam borang alamat. Tiada yang dipadam, hanya dinyahaktifkan."
      />
      <PostcodesTable rows={await getPostcodeService().list(user)} />
    </>
  )
}

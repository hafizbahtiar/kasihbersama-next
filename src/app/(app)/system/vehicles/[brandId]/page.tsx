import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { CatalogTable } from "@/features/system/components/catalog-table"
import { SystemHeading } from "@/features/system/components/system-heading"
import { getCatalogService } from "@/features/system/services"
import { openSystemPage } from "@/features/system/services/open-system-page"
import { BackButton } from "@/shared/components/navigation/back-button"

export const metadata: Metadata = { title: "Model" }

export default async function ModelsPage({
  params,
}: PageProps<"/system/vehicles/[brandId]">) {
  const { brandId } = await params
  const path = `/system/vehicles/${encodeURIComponent(brandId)}`
  const user = await openSystemPage(path)
  const opened = await getCatalogService().open(user, "brand", brandId)
  if (!opened) {
    notFound()
  }

  return (
    <>
      <BackButton href="/system/vehicles" />
      <SystemHeading
        title={opened.parent.name}
        description="Model di bawah jenama ini."
      />
      <CatalogTable
        level="model"
        rows={opened.rows}
        parentId={opened.parent.id}
        path={path}
      />
    </>
  )
}

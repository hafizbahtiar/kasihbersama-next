import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { CatalogTable } from "@/features/system/components/catalog-table"
import { SystemHeading } from "@/features/system/components/system-heading"
import { getCatalogService } from "@/features/system/services"
import { openSystemPage } from "@/features/system/services/open-system-page"
import { BackButton } from "@/shared/components/navigation/back-button"

export const metadata: Metadata = { title: "Varian" }

export default async function VariantsPage({
  params,
}: PageProps<"/system/vehicles/[brandId]/[modelId]">) {
  const { brandId, modelId } = await params
  const brandPath = `/system/vehicles/${encodeURIComponent(brandId)}`
  const path = `${brandPath}/${encodeURIComponent(modelId)}`
  const user = await openSystemPage(path)
  const opened = await getCatalogService().open(user, "model", modelId)
  if (opened?.parent.parentId !== brandId) {
    notFound()
  }

  return (
    <>
      <BackButton href={brandPath} />
      <SystemHeading
        title={opened.parent.name}
        description="Varian model ini."
      />
      <CatalogTable
        level="variant"
        rows={opened.rows}
        parentId={opened.parent.id}
        path={path}
      />
    </>
  )
}

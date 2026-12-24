import type { Metadata } from "next"

import { CatalogTable } from "@/features/system/components/catalog-table"
import { SystemHeading } from "@/features/system/components/system-heading"
import { getCatalogService } from "@/features/system/services"
import { openSystemPage } from "@/features/system/services/open-system-page"

const PATH = "/system/vehicles"

export const metadata: Metadata = { title: "Katalog kenderaan" }

export default async function BrandsPage() {
  const user = await openSystemPage(PATH)

  return (
    <>
      <SystemHeading
        title="Katalog kenderaan"
        description="Jenama, model dan varian dalam borang kenderaan. Tiada yang dipadam: yang dinyahaktifkan hilang daripada pilihan, tetapi kekal pada kenderaan yang memakainya."
      />
      <CatalogTable
        level="brand"
        rows={await getCatalogService().listBrands(user)}
        path={PATH}
      />
    </>
  )
}

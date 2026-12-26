import type { Metadata } from "next"

import { BusinessHeading } from "@/features/profile/components/business-heading"
import { BusinessSettings } from "@/features/profile/components/business-settings"
import {
  canCheckWithLhdn,
  getAddressService,
} from "@/features/profile/services"
import { openBusiness } from "@/features/profile/services/open-business"

export const metadata: Metadata = { title: "Tetapan" }

export default async function BusinessSettingsPage({
  params,
}: PageProps<"/businesses/[businessId]/settings">) {
  const { businessId } = await params
  const { user, business } = await openBusiness(businessId, "settings")
  return (
    <>
      <BusinessHeading title="Tetapan" name={business.name} />
      <BusinessSettings
        business={business}
        addresses={await getAddressService().list(user)}
        canCheck={canCheckWithLhdn()}
      />
    </>
  )
}

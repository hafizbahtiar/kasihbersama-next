import type { Metadata } from "next"

import { CustomersTable } from "@/features/customers/components/customers-table"
import { getCustomerService } from "@/features/customers/services"
import { BusinessHeading } from "@/features/profile/components/business-heading"
import { openBusiness } from "@/features/profile/services/open-business"

export const metadata: Metadata = { title: "Pelanggan" }

export default async function BusinessCustomersPage({
  params,
}: PageProps<"/businesses/[businessId]/customers">) {
  const { businessId } = await params
  const { user, business } = await openBusiness(businessId, "customers")
  return (
    <>
      <BusinessHeading title="Pelanggan" name={business.name} />
      <CustomersTable
        businessId={businessId}
        customers={await getCustomerService().list(user, businessId)}
      />
    </>
  )
}

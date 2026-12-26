import type { Metadata } from "next"

import { getCustomerService } from "@/features/customers/services"
import { businessPath } from "@/features/profile/lib/business-pages"
import { openBusiness } from "@/features/profile/services/open-business"
import { soldSen } from "@/features/sales/lib/profit"
import { getSaleService } from "@/features/sales/services"
import { PaymentsView } from "@/features/tasks/components/payments-view"
import { sortMyTasks } from "@/features/tasks/lib/my-tasks"
import {
  monthBefore,
  monthToShow,
  spentOn,
  totalSen,
  unpaidBy,
} from "@/features/tasks/lib/payments"
import {
  getPersonalTaskService,
  getReceiptReaderName,
} from "@/features/tasks/services"
import { inMalaysia } from "@/shared/lib/format-date"

// Not its name: a tab title is easily seen by others.
export const metadata: Metadata = { title: "Perniagaan" }

export default async function BusinessPage({
  params,
  searchParams,
}: PageProps<"/businesses/[businessId]">) {
  const { businessId } = await params
  const { user, business, names } = await openBusiness(businessId)
  const today = inMalaysia(new Date()).day
  const month = monthToShow((await searchParams).month, today)
  const service = getPersonalTaskService()
  const saleService = getSaleService()
  const [
    payments,
    before,
    openTasks,
    readBy,
    years,
    sales,
    soldBefore,
    saleYears,
    customers,
  ] = await Promise.all([
    service.listPayments(user, month),
    service.listPayments(user, monthBefore(month)),
    service.listOpen(user),
    getReceiptReaderName(),
    service.listBusinessYears(user),
    saleService.list(user, month),
    saleService.list(user, monthBefore(month)),
    saleService.listYears(user),
    getCustomerService().list(user, businessId),
  ])
  const isOfThis = (record: { businessId: string | null }) =>
    record.businessId === businessId
  const { mine } = sortMyTasks(user.id, [], spentOn(openTasks, businessId))
  const bills = mine.filter(({ isBill }) => isBill)

  return (
    <>
      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight wrap-anywhere">
          {business.name}
        </h1>
        <p className="text-muted-foreground">
          Perniagaan anda. Hanya anda melihatnya.
        </p>
      </div>
      <PaymentsView
        userId={user.id}
        businesses={names}
        businessId={businessId}
        years={[
          ...new Set(
            [...years, ...saleYears].filter(isOfThis).map(({ year }) => year)
          ),
        ]
          .sort()
          .reverse()}
        sales={sales.filter(isOfThis)}
        customers={customers.map(({ id, name, phone }) => ({
          id,
          name,
          phone,
        }))}
        lastSold={soldSen(soldBefore.filter(isOfThis))}
        payments={spentOn(payments, businessId)}
        readBy={readBy}
        lastMonth={totalSen(spentOn(before, businessId))}
        unpaid={unpaidBy(bills, month)}
        month={month}
        isCurrentMonth={today.startsWith(month)}
        href={`${businessPath(businessId)}?`}
      />
    </>
  )
}

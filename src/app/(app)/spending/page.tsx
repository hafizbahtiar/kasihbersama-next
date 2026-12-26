import type { Metadata } from "next"

import { requireUser } from "@/features/auth/services/session"
import { getTaxProfileService } from "@/features/profile/services"
import { PaymentsView } from "@/features/tasks/components/payments-view"
import {
  monthBefore,
  monthToShow,
  spentOn,
  totalSen,
  unpaidBy,
} from "@/features/tasks/lib/payments"
import {
  getReceiptReaderName,
  getPersonalTaskService,
} from "@/features/tasks/services"
import { SettingsTabs } from "@/shared/components/layout/settings-tabs"
import { inMalaysia } from "@/shared/lib/format-date"

export const metadata: Metadata = { title: "Belanja saya" }

export default async function SpendingPage({
  searchParams,
}: PageProps<"/spending">) {
  const user = await requireUser("/spending")
  const today = inMalaysia(new Date()).day
  const month = monthToShow((await searchParams).month, today)
  const service = getPersonalTaskService()
  const [payments, before, tasks, readBy, businesses, years] =
    await Promise.all([
      service.listPayments(user, month),
      service.listPayments(user, monthBefore(month)),
      service.list(user),
      getReceiptReaderName(),
      getTaxProfileService().listBusinesses(user),
      service.listBusinessYears(user),
    ])
  const viewOf = (businessId?: string) => (
    <PaymentsView
      userId={user.id}
      businesses={businesses}
      businessId={businessId}
      years={years
        .filter((each) => businessId && each.businessId === businessId)
        .map(({ year }) => year)}
      payments={spentOn(payments, businessId)}
      readBy={readBy}
      lastMonth={totalSen(spentOn(before, businessId))}
      unpaid={unpaidBy(spentOn(tasks, businessId), month)}
      month={month}
      isCurrentMonth={today.startsWith(month)}
      href={businessId ? `/spending?tab=${businessId}&` : "/spending?"}
    />
  )
  return (
    <>
      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Belanja saya
        </h1>
        <p className="text-muted-foreground">
          Hanya anda melihatnya. Belanja keluarga ada dalam circle.
        </p>
      </div>
      {businesses.length ? (
        <SettingsTabs
          label="Belanja untuk"
          tabs={[
            { id: "own", title: "Diri sendiri", content: viewOf() },
            ...businesses.map(({ id, name }) => ({
              id,
              title: name,
              content: viewOf(id),
            })),
          ]}
        />
      ) : (
        viewOf()
      )}
    </>
  )
}

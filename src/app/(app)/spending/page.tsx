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
import { inMalaysia } from "@/shared/lib/format-date"

export const metadata: Metadata = { title: "Belanja saya" }

/** One's own only: each business has a page of its own. */
export default async function SpendingPage({
  searchParams,
}: PageProps<"/spending">) {
  const user = await requireUser("/spending")
  const today = inMalaysia(new Date()).day
  const month = monthToShow((await searchParams).month, today)
  const service = getPersonalTaskService()
  const [payments, before, tasks, readBy, businesses] = await Promise.all([
    service.listPayments(user, month),
    service.listPayments(user, monthBefore(month)),
    service.listOpen(user),
    getReceiptReaderName(),
    getTaxProfileService().listBusinesses(user),
  ])
  return (
    <>
      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Belanja saya
        </h1>
        <p className="text-muted-foreground">
          {businesses.length
            ? "Untuk diri sendiri, dan hanya anda melihatnya. Belanja keluarga ada dalam circle, dan belanja perniagaan ada dalam halamannya."
            : "Hanya anda melihatnya. Belanja keluarga ada dalam circle."}
        </p>
      </div>
      <PaymentsView
        userId={user.id}
        businesses={businesses}
        payments={spentOn(payments)}
        readBy={readBy}
        lastMonth={totalSen(spentOn(before))}
        unpaid={unpaidBy(spentOn(tasks), month)}
        month={month}
        isCurrentMonth={today.startsWith(month)}
        href="/spending?"
      />
    </>
  )
}

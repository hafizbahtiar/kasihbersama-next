import type { Metadata } from "next"

import { SectionHeading } from "@/features/circles/components/section-heading"
import { circlePath } from "@/features/circles/lib/sections"
import { openSection } from "@/features/circles/services/open-section"
import { PaymentsView } from "@/features/tasks/components/payments-view"
import {
  monthBefore,
  monthToShow,
  totalSen,
  unpaidBy,
} from "@/features/tasks/lib/payments"
import { getReceiptReaderName, getTaskService } from "@/features/tasks/services"
import { inMalaysia } from "@/shared/lib/format-date"

// Not the circle's name: a tab title is easily seen by others.
export const metadata: Metadata = { title: "Belanja" }

export default async function PaymentsPage({
  params,
  searchParams,
}: PageProps<"/circles/[circleId]/payments">) {
  const { circleId } = await params
  const { user, circle } = await openSection(circleId, "payments")
  const today = inMalaysia(new Date()).day
  const month = monthToShow((await searchParams).month, today)
  const [payments, before, tasks, readBy] = await Promise.all([
    getTaskService().listPayments(user, circleId, month),
    getTaskService().listPayments(user, circleId, monthBefore(month)),
    getTaskService().list(user, circleId),
    getReceiptReaderName(),
  ])
  return (
    <>
      <SectionHeading circle={circle} slug="payments" />
      <PaymentsView
        circle={circle}
        userId={user.id}
        payments={payments}
        readBy={readBy}
        lastMonth={totalSen(before)}
        unpaid={unpaidBy(tasks, month)}
        month={month}
        isCurrentMonth={today.startsWith(month)}
        href={`${circlePath(circle.id, "payments")}?`}
      />
    </>
  )
}

import type { Metadata } from "next"

import { BusinessHeading } from "@/features/profile/components/business-heading"
import { openBusiness } from "@/features/profile/services/open-business"
import { TasksTable } from "@/features/tasks/components/tasks-table"
import { sortMyTasks } from "@/features/tasks/lib/my-tasks"
import { spentOn } from "@/features/tasks/lib/payments"
import { getPersonalTaskService } from "@/features/tasks/services"

export const metadata: Metadata = { title: "Bil" }

export default async function BusinessBillsPage({
  params,
}: PageProps<"/businesses/[businessId]/bills">) {
  const { businessId } = await params
  const { user, business, names } = await openBusiness(businessId, "bills")
  const open = await getPersonalTaskService().listOpen(user)
  const { mine } = sortMyTasks(user.id, [], spentOn(open, businessId))
  return (
    <>
      <BusinessHeading title="Bil" name={business.name} />
      <TasksTable
        view="bills"
        tasks={mine.filter(({ isBill }) => isBill)}
        places={[]}
        businesses={names}
        businessId={businessId}
        userId={user.id}
      />
    </>
  )
}

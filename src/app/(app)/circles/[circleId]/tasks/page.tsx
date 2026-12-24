import type { Metadata } from "next"

import { SectionHeading } from "@/features/circles/components/section-heading"
import { openSection } from "@/features/circles/services/open-section"
import { getPersonService } from "@/features/persons/services"
import { TasksTable } from "@/features/tasks/components/tasks-table"
import { getTaskService } from "@/features/tasks/services"

// Not the circle's name: a tab title is easily seen by others.
export const metadata: Metadata = { title: "Tugasan" }

export default async function TasksPage({
  params,
}: PageProps<"/circles/[circleId]/tasks">) {
  const { circleId } = await params
  const { user, circle, members } = await openSection(circleId, "tasks")
  const [tasks, persons] = await Promise.all([
    getTaskService().list(user, circleId),
    getPersonService().list(user, circleId),
  ])
  return (
    <>
      <SectionHeading circle={circle} slug="tasks" />
      <TasksTable
        tasks={tasks.map((task) => ({ ...task, circle }))}
        places={[{ circle, persons, members }]}
        userId={user.id}
      />
    </>
  )
}

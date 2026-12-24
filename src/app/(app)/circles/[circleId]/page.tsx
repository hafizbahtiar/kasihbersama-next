import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { requireUser } from "@/features/auth/services/session"
import { CircleView } from "@/features/circles/components/circle-view"
import { getCircleService } from "@/features/circles/services"
import { PersonsTable } from "@/features/persons/components/persons-table"
import { getPersonService } from "@/features/persons/services"
import { TasksTable } from "@/features/tasks/components/tasks-table"
import { getTaskService } from "@/features/tasks/services"

// Not the circle's name: a tab title is easily seen by others.
export const metadata: Metadata = { title: "Circle keluarga" }

export default async function CirclePage({
  params,
}: {
  params: Promise<{ circleId: string }>
}) {
  const { circleId } = await params
  const user = await requireUser(`/circles/${encodeURIComponent(circleId)}`)
  const [details, persons, tasks] = await Promise.all([
    getCircleService().getCircle(user, circleId),
    getPersonService().list(user, circleId),
    getTaskService().list(user, circleId),
  ])
  if (!details) {
    notFound()
  }
  return (
    <CircleView
      details={details}
      userId={user.id}
      hasPersons={persons.length > 0}
      tasks={
        <TasksTable
          circle={details.circle}
          tasks={tasks}
          persons={persons}
          members={details.members}
          userId={user.id}
        />
      }
      persons={
        <PersonsTable
          circle={details.circle}
          persons={persons}
          members={details.members}
        />
      }
    />
  )
}

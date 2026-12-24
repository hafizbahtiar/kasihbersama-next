import type { Metadata } from "next"
import { UsersRoundIcon } from "lucide-react"

import { UpcomingEvents } from "@/features/calendar/components/upcoming-events"
import {
  buildCalendar,
  calendarPath,
  listItems,
  upcomingDays,
} from "@/features/calendar/lib/calendar"
import { getEventService } from "@/features/calendar/services"
import { OverviewCards } from "@/features/circles/components/overview-cards"
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from "@/features/circles/lib/labels"
import {
  canDoTasks,
  canManagePersons,
} from "@/features/circles/lib/permissions"
import { circlePath } from "@/features/circles/lib/sections"
import { openSection } from "@/features/circles/services/open-section"
import { getPersonService } from "@/features/persons/services"
import { ShiftsTable } from "@/features/shifts/components/shifts-table"
import { isForToday } from "@/features/shifts/lib/week"
import { getShiftService } from "@/features/shifts/services"
import { TasksTable } from "@/features/tasks/components/tasks-table"
import { needsAttention } from "@/features/tasks/lib/status"
import { getTaskService } from "@/features/tasks/services"
import { TableHeading } from "@/shared/components/data-table/table-heading"
import { LinkButton } from "@/shared/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/components/ui/empty"
import { inMalaysia } from "@/shared/lib/format-date"

// Not the circle's name: a tab title is easily seen by others.
export const metadata: Metadata = { title: "Ringkasan circle" }

export default async function CirclePage({
  params,
}: PageProps<"/circles/[circleId]">) {
  const { circleId } = await params
  const { user, circle, members } = await openSection(circleId)
  const now = new Date()
  const day = inMalaysia(now).day
  const days = upcomingDays(day)
  const [persons, tasks, shifts, events] = await Promise.all([
    getPersonService().list(user, circleId),
    getTaskService().list(user, circleId),
    getShiftService().list(user, circleId),
    getEventService().list(user, circleId, day, days[days.length - 1]),
  ])
  const open = tasks.filter((task) => task.status !== "done")
  const late = open.filter((task) => task.status === "late").length
  const today = shifts.filter((shift) => isForToday(shift, now))
  const free = today.filter((shift) => !shift.assigneeId).length
  const shared = { circle, persons, members, userId: user.id }

  return (
    <>
      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          {circle.name}
        </h1>
        <p className="text-muted-foreground">
          Anda {ROLE_LABELS[circle.role].toLowerCase()}.{" "}
          {ROLE_DESCRIPTIONS[circle.role]}
        </p>
      </div>
      {persons.length || tasks.length || shifts.length || events.length ? (
        <>
          <OverviewCards
            cards={[
              {
                title: "Tugasan belum selesai",
                count: open.length,
                note: late ? `${late} lewat` : "Tiada yang lewat",
                href: circlePath(circle.id, "tasks"),
              },
              {
                title: "Giliran hari ini",
                count: today.length,
                note: free
                  ? `${free} belum ada orang`
                  : today.length
                    ? "Semua ada orang"
                    : "Tiada giliran",
                href: circlePath(circle.id, "shifts"),
              },
              {
                title: "Profil keluarga",
                count: persons.length,
                note: "Dalam circle ini",
                href: circlePath(circle.id, "persons"),
              },
              {
                title: "Ahli",
                count: members.length,
                note: "Termasuk anda",
                href: circlePath(circle.id, "members"),
              },
            ]}
          />
          <TasksTable
            {...shared}
            tasks={open.filter((task) => needsAttention(task, now)).slice(0, 5)}
            summary={
              <TableHeading
                title="Tugasan yang perlu perhatian"
                href={circlePath(circle.id, "tasks")}
              />
            }
          />
          <UpcomingEvents
            userId={user.id}
            items={listItems(
              buildCalendar({
                days,
                today: day,
                sources: [
                  { circle, events, vehicles: [], tasks: [], shifts: [] },
                ],
              }),
              days
            ).slice(0, 5)}
            summary={
              <TableHeading
                title="Acara akan datang"
                href={calendarPath({
                  day,
                  range: "month",
                  view: "grid",
                  circleId: circle.id,
                })}
              />
            }
          />
          {/* Not every family has shifts. */}
          {shifts.length ? (
            <ShiftsTable
              {...shared}
              shifts={today}
              summary={
                <TableHeading
                  title="Giliran hari ini"
                  href={circlePath(circle.id, "shifts")}
                />
              }
            />
          ) : null}
        </>
      ) : (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <UsersRoundIcon />
            </EmptyMedia>
            <EmptyTitle>Mula urus keluarga bersama</EmptyTitle>
            <EmptyDescription>
              Tugasan, acara dan giliran hari ini akan muncul di sini.
            </EmptyDescription>
          </EmptyHeader>
          {canDoTasks(circle.role) ? (
            <EmptyContent>
              <LinkButton href={circlePath(circle.id, "tasks")}>
                Tambah tugasan
              </LinkButton>
              {canManagePersons(circle.role) ? (
                <LinkButton
                  href={circlePath(circle.id, "persons")}
                  variant="outline"
                >
                  Tambah profil keluarga
                </LinkButton>
              ) : null}
            </EmptyContent>
          ) : null}
        </Empty>
      )}
    </>
  )
}

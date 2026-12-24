import type { Metadata } from "next"

import { AccountGreeting } from "@/features/auth/components/account-greeting"
import { requireUser } from "@/features/auth/services/session"
import { UpcomingEvents } from "@/features/calendar/components/upcoming-events"
import {
  buildCalendar,
  CALENDAR_PATH,
  listItems,
  upcomingDays,
} from "@/features/calendar/lib/calendar"
import { getEventService } from "@/features/calendar/services"
import { NoCircles } from "@/features/circles/components/create-circle"
import { ReceivedInvitations } from "@/features/circles/components/received-invitations"
import { colorsOf } from "@/features/circles/lib/colors"
import { getCircleService } from "@/features/circles/services"
import { ListsBoard } from "@/features/lists/components/lists-board"
import { getListService } from "@/features/lists/services"
import { getPersonService } from "@/features/persons/services"
import { TasksTable } from "@/features/tasks/components/tasks-table"
import { sortMyTasks } from "@/features/tasks/lib/my-tasks"
import {
  getPersonalTaskService,
  getTaskService,
} from "@/features/tasks/services"
import { TableHeading } from "@/shared/components/data-table/table-heading"
import { SettingsTabs } from "@/shared/components/layout/settings-tabs"
import { inMalaysia } from "@/shared/lib/format-date"

export const metadata: Metadata = { title: "Laman utama" }

export default async function HomePage() {
  const user = await requireUser("/home")
  const service = getCircleService()
  const today = inMalaysia(new Date()).day
  const days = upcomingDays(today)
  const period = [today, days[days.length - 1]] as const
  const [circles, invitations, ownTasks, ownEvents, ownLists] =
    await Promise.all([
      service.listCircles(user),
      service.listReceivedInvitations(user),
      getPersonalTaskService().list(user),
      getEventService().listOwn(user, ...period),
      getListService().list(user, null),
    ])
  // shortcut: a few queries for each circle, which the plan keeps to a few.
  const places = await Promise.all(
    circles.map(async (circle) => {
      const [details, persons, tasks, events, lists] = await Promise.all([
        service.getCircle(user, circle.id),
        getPersonService().list(user, circle.id),
        getTaskService().list(user, circle.id),
        getEventService().list(user, circle.id, ...period),
        getListService().list(user, circle.id),
      ])
      const members = details?.members ?? []
      return { circle, members, persons, tasks, events, lists }
    })
  )
  const { mine, free } = sortMyTasks(user.id, places, ownTasks)
  const events = listItems(
    buildCalendar({
      days,
      today,
      sources: places.map(({ circle, events }) => ({
        circle,
        events,
        vehicles: [],
        tasks: [],
      })),
      ownEvents,
    }),
    days
  )
  const shared = {
    places: places.map(({ circle, persons, members }) => ({
      circle,
      persons,
      members,
    })),
    userId: user.id,
  }

  return (
    <div className="group/page space-y-10">
      {/* On a phone, an open list needs the room. */}
      <div className="max-sm:group-has-data-list-open/page:hidden">
        <AccountGreeting user={user} />
      </div>
      {invitations.length ? (
        <ReceivedInvitations invitations={invitations} />
      ) : null}
      {circles.length ? null : <NoCircles />}
      <SettingsTabs
        label="Untuk anda"
        tabs={[
          {
            id: "tasks",
            title: "Tugasan",
            content: <TasksTable {...shared} view="mine" tasks={mine} />,
          },
          ...(circles.length
            ? [
                {
                  id: "free",
                  title: free.length
                    ? `Belum ada orang (${free.length})`
                    : "Belum ada orang",
                  content: <TasksTable {...shared} view="free" tasks={free} />,
                },
              ]
            : []),
          {
            id: "lists",
            title: "Senarai",
            content: (
              <ListsBoard
                places={[
                  { circle: null, lists: ownLists },
                  ...places.map(({ circle, lists }) => ({ circle, lists })),
                ]}
                user={user}
              />
            ),
          },
          {
            id: "events",
            title: "Acara",
            content: (
              <UpcomingEvents
                colors={colorsOf(circles)}
                userId={user.id}
                items={events.slice(0, 5)}
                summary={
                  <TableHeading
                    title="Acara akan datang"
                    href={CALENDAR_PATH}
                  />
                }
              />
            ),
          },
        ]}
      />
    </div>
  )
}

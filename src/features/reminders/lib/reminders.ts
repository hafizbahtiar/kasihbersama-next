import {
  calendarPath,
  formatDayMonth,
  groupEvents,
} from "../../calendar/lib/calendar.ts"
import { datesOf, isSpread } from "../../calendar/lib/event-time.ts"
import type { EventRef, FamilyEvent } from "../../calendar/types/calendar.ts"
import { canDoTasks } from "../../circles/lib/permissions.ts"
import { circlePath } from "../../circles/lib/sections.ts"
import type { Circle, CircleColor } from "../../circles/types/circle.ts"
import {
  ASK_REMINDER,
  lastDayToAsk,
  stepOf,
} from "../../tasks/lib/e-invoice.ts"
import { businessPath } from "../../profile/lib/business-pages.ts"
import { sortMyTasks, type MyTask } from "../../tasks/lib/my-tasks.ts"
import type { ListedTask, Task } from "../../tasks/types/task.ts"
import type { Vehicle } from "../../vehicles/types/vehicle.ts"
import { addDays, formatTime } from "../../../shared/lib/days.ts"
import { formatSen } from "../../../shared/lib/format-money.ts"
import { inMalaysia } from "../../../shared/lib/format-date.ts"
import type { Reminder, ReminderGroup } from "../types/reminder.ts"

const DAY_MS = 24 * 60 * 60_000
/** How many days before, for the papers, a service and a bill. */
const PAPERS = 30
const SERVICE = 14
const BILL = 7

/** The days events are needed for. One from yesterday may end this morning. */
export const reminderDays = (today: string) =>
  [-1, 0, 1].map((count) => addDays(today, count))

/** The month whose receipts are needed, when it is almost over. */
export const monthToAsk = (today: string) =>
  today >= addDays(lastDayToAsk(today), -ASK_REMINDER)
    ? today.slice(0, 7)
    : undefined

/** How long this day still lasts in Malaysia, which has no summer time. */
export const msToTomorrow = (now: Date) =>
  DAY_MS - ((now.getTime() + 8 * 60 * 60_000) % DAY_MS)

type Dated = Omit<Reminder, "group"> & { day: string; time?: string | null }

/**
 * What the reader has to deal with, the most overdue first. Nothing is stored:
 * one leaves once it is done, over, or has a new date.
 */
export function buildReminders({
  now,
  userId,
  sources,
  colors,
  ownTasks,
  ownEvents,
  ownVehicles,
  receipts,
}: {
  now: Date
  userId: string
  sources: { circle: Circle; tasks: ListedTask[]; events: FamilyEvent[] }[]
  colors: Record<string, CircleColor>
  ownTasks: ListedTask[]
  ownEvents: FamilyEvent[]
  ownVehicles: Vehicle[]
  /** Those of `monthToAsk`, one's own without a circle. */
  receipts: { circle?: Circle; receipt: Task }[]
}): Reminder[] {
  const { day: today, time } = inMalaysia(now)
  const tomorrow = addDays(today, 1)
  const placeOf = (circles: (Circle | undefined)[]) => {
    const [first] = circles
    return {
      place: first
        ? circles.map((circle) => circle?.name).join(", ")
        : "Saya sahaja",
      color: first && colors[first.id],
    }
  }

  const { mine, free } = sortMyTasks(userId, sources, ownTasks)
  const taskItem = (task: MyTask): Dated[] =>
    task.status !== "done" &&
    task.dueOn &&
    task.dueOn <= (task.isBill ? addDays(today, BILL) : tomorrow)
      ? [
          {
            id: task.id,
            kind: "task",
            title: task.title,
            ...placeOf([task.circle]),
            day: task.dueOn,
            time: task.dueAt,
            when: whenOf(task.dueOn, today, task.dueAt),
            amount: task.amountSen ? formatSen(task.amountSen) : undefined,
            href: `/home?tab=tasks&open=${task.id}`,
          },
        ]
      : []

  const eventItems = (refs: EventRef[]): Dated[] =>
    datesOf(refs[0].event, reminderDays(today))
      .filter(
        ({ day, endsOn, endsAt }) =>
          day <= tomorrow &&
          `${endsOn ?? day} ${endsAt ?? "24:00"}` > `${today} ${time}`
      )
      .map((event) => {
        const { id, title, startsAt } = event
        const isUnderWay = event.day < today
        // A trip is on each of its days, a late night only on its first.
        const day = isUnderWay && isSpread(event) ? today : event.day
        const path = calendarPath({
          day,
          range: "month",
          view: "grid",
          circleId: null,
        })
        return {
          id: `${id} ${event.day}`,
          kind: "event",
          title,
          ...placeOf(refs.map(({ circle }) => circle)),
          day: isUnderWay ? today : event.day,
          // Already going on, so before what is still to start.
          time: isUnderWay ? null : startsAt,
          when: isUnderWay
            ? untilOf(event, today)
            : whenOf(event.day, today, startsAt) || "Sepanjang hari",
          href: `${path}&open=${id}`,
        }
      })

  const vehicleItems = (vehicle: Vehicle): Dated[] =>
    [
      {
        day: vehicle.roadTaxOn,
        before: PAPERS,
        title: `Cukai jalan ${vehicle.name} tamat`,
      },
      {
        day: vehicle.insuranceOn,
        before: PAPERS,
        title: `Insurans ${vehicle.name} tamat`,
      },
      {
        day: vehicle.nextServiceOn,
        before: SERVICE,
        title: `Servis ${vehicle.name}`,
      },
    ].flatMap(({ day, before, title }): Dated[] =>
      day && day <= addDays(today, before)
        ? [
            {
              id: `${vehicle.id} ${title}`,
              kind: "vehicle",
              title,
              place: "Kenderaan saya",
              day,
              when: whenOf(day, today),
              href: `/vehicles/${vehicle.id}`,
            },
          ]
        : []
    )

  /** Asked for later, the seller may refuse. */
  const receiptItems = receipts
    .filter(
      ({ circle, receipt }) =>
        stepOf(receipt) === "wanted" &&
        (!circle || (receipt.createdBy === userId && canDoTasks(circle.role)))
    )
    .map(({ circle, receipt }): Dated => {
      const day = lastDayToAsk(receipt.paidOn!)
      const page = circle
        ? circlePath(circle.id, "payments")
        : receipt.businessId
          ? businessPath(receipt.businessId)
          : "/spending"
      return {
        id: `${receipt.id} e-invoice`,
        kind: "task",
        title: `Minta e-Invois: ${receipt.title}`,
        ...placeOf([circle]),
        day,
        when: whenOf(day, today),
        href: `${page}?month=${day.slice(0, 7)}&open=${receipt.id}`,
      }
    })

  return [
    ...receiptItems,
    ...mine.flatMap(taskItem),
    // Nobody has these, and unpaid they would be forgotten: everyone who could
    // take one hears of it.
    ...free
      .filter(({ isBill }) => isBill)
      .flatMap(taskItem)
      .map((item) => ({
        ...item,
        place: `${item.place}, belum ada orang`,
        href: `/home?tab=free&open=${item.id}`,
      })),
    ...groupEvents(sources, ownEvents).flatMap(eventItems),
    ...ownVehicles.flatMap(vehicleItems),
  ]
    .sort((a, b) => compare(sortKey(a), sortKey(b)))
    .map(({ id, day, kind, title, place, color, when, amount, href }) => ({
      id,
      group: groupOf(day, today),
      kind,
      title,
      place,
      color,
      when,
      amount,
      href,
    }))
}

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
const sortKey = ({ day, time }: Dated) => `${day} ${time ?? ""}`

const groupOf = (day: string, today: string): ReminderGroup =>
  day < today ? "late" : day === today ? "today" : "soon"

function whenOf(day: string, today: string, time?: string | null) {
  const at = time ? formatTime(time) : ""
  if (day < today) {
    const days = (Date.parse(today) - Date.parse(day)) / 86_400_000
    return days === 1 ? "Semalam" : `${days} hari lewat`
  }
  if (day === today) {
    return at
  }
  return day === addDays(today, 1)
    ? ["Esok", at].filter(Boolean).join(", ")
    : formatDayMonth(day)
}

const untilOf = (
  { endsOn, endsAt }: Pick<FamilyEvent, "endsOn" | "endsAt">,
  today: string
) =>
  endsOn && endsOn > today
    ? `Hingga ${formatDayMonth(endsOn)}`
    : endsAt
      ? `Hingga ${formatTime(endsAt)}`
      : "Hari terakhir"

/** What the bell counts: only what cannot wait for tomorrow. */
export const urgentCount = (reminders: Reminder[]) =>
  reminders.filter(({ group }) => group !== "soon").length

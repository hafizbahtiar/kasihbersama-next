"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  CalendarDaysIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ListIcon,
  PlusIcon,
} from "lucide-react"

import { CircleColorPicker } from "@/features/circles/components/circle-color-picker"
import { canDoTasks } from "@/features/circles/lib/permissions"
import type { Circle, CircleColor } from "@/features/circles/types/circle"
import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { ResponsiveDialog } from "@/shared/components/dialog/responsive-dialog"
import { Button, LinkButton } from "@/shared/components/ui/button"
import { ButtonGroup } from "@/shared/components/ui/button-group"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/shared/components/ui/toggle-group"
import { useOpenFromAddress } from "@/shared/hooks/use-open-from-address"
import { useQuickAction } from "@/shared/hooks/use-quick-action"

import {
  calendarPath,
  daysOf,
  formatLongDay,
  formatPeriod,
  listItems,
  stepDay,
} from "../lib/calendar"
import { isRestOn } from "../lib/week-grid"
import { NO_HOLIDAYS, unknownYears } from "../lib/holidays"
import type { CalendarItem, CalendarPeriod, EventRef } from "../types/calendar"
import { CalendarFilter } from "./calendar-filter"
import { CalendarTable } from "./calendar-table"
import { EventForm, RemoveEvent } from "./event-dialogs"
import { ItemChip } from "./item-chip"
import { ItemDetails } from "./item-details"
import { MonthGrid } from "./month-grid"
import { PeriodPicker } from "./period-picker"
import { WeekGrid } from "./week-grid"

type Dialog =
  | { kind: "day" | "add"; day: string }
  | { kind: "item"; item: CalendarItem }
  | { kind: "edit" | "remove"; refs: EventRef[] }

type CalendarProps = {
  /** All of theirs, also when only one is shown. */
  circles: Circle[]
  colors: Record<string, CircleColor>
  userId: string
  period: CalendarPeriod
  today: string
  /** Whose public holidays are among the items. */
  holidayPick: string
  /** For `itemDays` of the period. */
  items: CalendarItem[]
}

/** Give it the period as `key`: another one starts afresh. */
export function Calendar(props: CalendarProps) {
  const { circles, colors, userId, period, items } = props
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [dialog, setDialog] = useState<Dialog>()
  const days = daysOf(period.day, period.range)
  const writable = circles.filter(({ role }) => canDoTasks(role))
  // A viewer adds only events of their own, and not from within that circle.
  const canAdd =
    !period.circleId || writable.some(({ id }) => id === period.circleId)
  const close = () => setDialog(undefined)
  useOpenFromAddress((id) => {
    const found = items.filter(({ refs }) =>
      refs?.some(({ event }) => event.id === id)
    )
    const item = found.find(({ day }) => day === period.day) ?? found[0]
    if (item) {
      setDialog({ kind: "item", item })
    }
    return Boolean(item)
  })

  return (
    <>
      <CalendarView
        {...props}
        canAdd={canAdd}
        isBusy={isBusy}
        setDialog={setDialog}
      />

      <DialogPresence>
        {dialog?.kind === "day" ? (
          <ResponsiveDialog
            isOpen
            onOpenChange={close}
            title={formatLongDay(dialog.day)}
            footer={
              canAdd ? (
                <Button
                  onPress={() => setDialog({ kind: "add", day: dialog.day })}
                >
                  Tambah acara
                </Button>
              ) : undefined
            }
          >
            <DayItems
              day={dialog.day}
              items={items}
              colors={colors}
              onItem={(item) => setDialog({ kind: "item", item })}
            />
          </ResponsiveDialog>
        ) : null}
      </DialogPresence>
      <DialogPresence>
        {dialog?.kind === "item" ? (
          <ItemDetails
            item={dialog.item}
            userId={userId}
            onClose={close}
            onEdit={(refs) => setDialog({ kind: "edit", refs })}
            onRemove={(refs) => setDialog({ kind: "remove", refs })}
          />
        ) : null}
      </DialogPresence>
      <DialogPresence>
        {dialog?.kind === "add" || dialog?.kind === "edit" ? (
          <EventForm
            writable={writable}
            circleId={period.circleId}
            day={dialog.kind === "add" ? dialog.day : period.day}
            editing={dialog.kind === "edit" ? dialog.refs : undefined}
            onSaved={(saved) => {
              if (
                saved.day <= days[days.length - 1] &&
                (saved.repeat || (saved.endsOn ?? saved.day) >= days[0])
              ) {
                router.refresh()
              } else {
                // Go where it went, or it seems lost.
                router.push(calendarPath({ ...period, day: saved.day }))
              }
            }}
            onClose={close}
          />
        ) : null}
      </DialogPresence>
      <DialogPresence>
        {dialog?.kind === "remove" ? (
          <RemoveEvent removing={dialog.refs} run={run} onClose={close} />
        ) : null}
      </DialogPresence>
    </>
  )
}

/**
 * Everything but the dialogs. Apart, so that opening one does not draw every
 * day again first, which is felt as a stutter.
 */
function CalendarView({
  circles,
  colors,
  userId,
  period,
  today,
  holidayPick,
  items,
  canAdd,
  isBusy,
  setDialog,
}: CalendarProps & {
  canAdd: boolean
  isBusy: boolean
  /** The state's own setter, which never changes. */
  setDialog: (dialog: Dialog) => void
}) {
  const router = useRouter()
  const { day, range, view } = period
  const days = daysOf(day, range)
  const unknown = holidayPick === NO_HOLIDAYS ? [] : unknownYears(days)
  const add = () => setDialog({ kind: "add", day })
  const show = (change: Partial<CalendarPeriod>) =>
    router.push(calendarPath({ ...period, ...change }))
  const step = (count: 1 | -1) => {
    const target = stepDay(day, range, count, today)
    return {
      href: target && calendarPath({ ...period, day: target }),
      isDisabled: !target,
      variant: "outline" as const,
      size: "icon" as const,
      "aria-label": `${range === "week" ? "Minggu" : "Bulan"} ${
        count < 0 ? "sebelumnya" : "seterusnya"
      }`,
    }
  }
  const grid = {
    days,
    today,
    items,
    colors,
    onDay: (on: string) => setDialog({ kind: "day", day: on }),
    onItem: (item: CalendarItem) => setDialog({ kind: "item", item }),
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <LinkButton
          href={calendarPath({ ...period, day: today })}
          variant="outline"
        >
          Hari ini
        </LinkButton>
        <ButtonGroup aria-label="Tukar tarikh">
          <LinkButton {...step(-1)}>
            <ChevronLeftIcon />
          </LinkButton>
          <LinkButton {...step(1)}>
            <ChevronRightIcon />
          </LinkButton>
        </ButtonGroup>
        <h2
          className="mr-auto max-sm:order-first max-sm:w-full"
          aria-live="polite"
        >
          <PeriodPicker
            title={formatPeriod(days, range)}
            day={day}
            today={today}
            onPick={(target) => show({ day: target })}
          />
        </h2>
        <CalendarFilter
          circles={circles}
          circleId={period.circleId}
          onCircle={(circleId) => show({ circleId })}
          holidayPick={holidayPick}
        />
        <ToggleGroup
          aria-label="Tempoh"
          variant="outline"
          spacing={0}
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[range]}
          onSelectionChange={([key]) =>
            show({ range: key === "week" ? "week" : "month" })
          }
        >
          <ToggleGroupItem id="month">Bulan</ToggleGroupItem>
          <ToggleGroupItem id="week">Minggu</ToggleGroupItem>
        </ToggleGroup>
        <ToggleGroup
          aria-label="Paparan"
          variant="outline"
          spacing={0}
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[view]}
          onSelectionChange={([key]) =>
            show({ view: key === "list" ? "list" : "grid" })
          }
        >
          <ToggleGroupItem id="grid" aria-label="Kalendar">
            <CalendarDaysIcon />
            <span className="max-sm:hidden">Kalendar</span>
          </ToggleGroupItem>
          <ToggleGroupItem id="list" aria-label="Senarai">
            <ListIcon />
            <span className="max-sm:hidden">Senarai</span>
          </ToggleGroupItem>
        </ToggleGroup>
        {view === "grid" && canAdd ? (
          <Button onPress={add}>
            <PlusIcon data-icon="inline-start" />
            Tambah acara
          </Button>
        ) : null}
      </div>
      {view === "list" ? (
        <CalendarTable
          colors={colors}
          userId={userId}
          range={range}
          items={listItems(items, days)}
          isBusy={isBusy}
          onAdd={canAdd ? add : undefined}
          onOpen={grid.onItem}
          onEdit={(refs) => setDialog({ kind: "edit", refs })}
          onRemove={(refs) => setDialog({ kind: "remove", refs })}
        />
      ) : (
        <>
          {range === "week" ? (
            <WeekGrid {...grid} day={day} />
          ) : (
            <MonthGrid {...grid} />
          )}
          <Legend circles={circles} colors={colors} />
        </>
      )}
      {unknown.length ? (
        <p className="text-xs text-muted-foreground">
          Tarikh rasmi cuti umum {unknown.join(" dan ")} belum ada di sini.
        </p>
      ) : null}
    </>
  )
}

function DayItems({
  day,
  items,
  colors,
  onItem,
}: {
  day: string
  /** Of the whole period. */
  items: CalendarItem[]
  colors: Record<string, CircleColor>
  onItem: (item: CalendarItem) => void
}) {
  // What still goes on from the night before comes first.
  const shown = [
    ...items.filter((item) => isRestOn(item, day)),
    ...items.filter((item) => item.day === day),
  ]
  return shown.length ? (
    <div className="flex flex-col gap-1.5">
      {shown.map((item) => (
        <ItemChip
          key={item.id}
          item={item}
          colors={colors}
          onPress={onItem}
          isRest={item.day !== day}
          className="gap-2 rounded-md px-3 py-2 text-sm"
        />
      ))}
    </div>
  ) : (
    <p className="text-sm text-muted-foreground">
      Tiada apa-apa pada hari ini.
    </p>
  )
}

/** What the colours stand for. They are picked here too. */
function Legend({
  circles,
  colors,
}: {
  circles: Circle[]
  colors: Record<string, CircleColor>
}) {
  return (
    <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      {circles.map((circle) => (
        <li key={circle.id}>
          <CircleColorPicker
            circle={circle}
            color={colors[circle.id]}
            label={circle.name}
            variant="ghost"
          />
        </li>
      ))}
    </ul>
  )
}

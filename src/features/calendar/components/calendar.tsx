"use client"

import { memo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  CalendarDaysIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ListIcon,
  PlusIcon,
} from "lucide-react"

import { CircleColorPicker } from "@/features/circles/components/circle-color-picker"
import { COLORS } from "@/features/circles/lib/colors"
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
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { cn } from "@/shared/lib/utils"

import {
  calendarPath,
  daysOf,
  formatLongDay,
  formatPeriod,
  listItems,
  stepDay,
} from "../lib/calendar"
import { KINDS } from "../lib/kinds"
import type { CalendarItem, CalendarPeriod } from "../types/calendar"
import { CalendarTable } from "./calendar-table"
import {
  canRemove,
  EventForm,
  RemoveEvent,
  type EventRef,
} from "./event-dialogs"
import { ItemChip, KindIcon } from "./item-chip"
import { MonthGrid } from "./month-grid"
import { WeekGrid } from "./week-grid"

type Dialog =
  | { kind: "day" | "add"; day: string }
  | { kind: "item"; item: CalendarItem }
  | { kind: "edit" | "remove"; ref: EventRef }

type CalendarProps = {
  /** The address without its query. */
  base: string
  /** One for a circle's own calendar. */
  circles: Circle[]
  /** Set for all circles at once: each has a colour, and is named. */
  colors?: Record<string, CircleColor>
  userId: string
  period: CalendarPeriod
  today: string
  /** For `itemDays` of the period. */
  items: CalendarItem[]
}

/** Give it the period as `key`: another one starts afresh. */
export function Calendar(props: CalendarProps) {
  const { base, circles, colors, userId, period, items } = props
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [dialog, setDialog] = useState<Dialog>()
  const days = daysOf(period.day, period.range)
  const writable = circles.filter(({ role }) => canDoTasks(role))
  const close = () => setDialog(undefined)

  return (
    <>
      <CalendarView {...props} isBusy={isBusy} setDialog={setDialog} />

      <DialogPresence>
        {dialog?.kind === "day" ? (
          <ResponsiveDialog
            isOpen
            onOpenChange={close}
            title={formatLongDay(dialog.day)}
            footer={
              writable.length ? (
                <Button
                  onPress={() => setDialog({ kind: "add", day: dialog.day })}
                >
                  Tambah acara
                </Button>
              ) : undefined
            }
          >
            <DayItems
              items={items.filter((item) => item.day === dialog.day)}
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
            isAll={colors !== undefined}
            userId={userId}
            onClose={close}
            onEdit={(ref) => setDialog({ kind: "edit", ref })}
            onRemove={(ref) => setDialog({ kind: "remove", ref })}
          />
        ) : null}
      </DialogPresence>
      <DialogPresence>
        {dialog?.kind === "add" || dialog?.kind === "edit" ? (
          <EventForm
            writable={writable}
            day={dialog.kind === "add" ? dialog.day : period.day}
            editing={dialog.kind === "edit" ? dialog.ref : undefined}
            isAll={colors !== undefined}
            onSaved={(saved) => {
              if (
                saved.day <= days[days.length - 1] &&
                (saved.endsOn ?? saved.day) >= days[0]
              ) {
                router.refresh()
              } else {
                // Go where it went, or it seems lost.
                router.push(calendarPath(base, { ...period, day: saved.day }))
              }
            }}
            onClose={close}
          />
        ) : null}
      </DialogPresence>
      <DialogPresence>
        {dialog?.kind === "remove" ? (
          <RemoveEvent removing={dialog.ref} run={run} onClose={close} />
        ) : null}
      </DialogPresence>
    </>
  )
}

/**
 * Everything but the dialogs. Apart, so that opening one does not draw every
 * day again first, which is felt as a stutter.
 */
const CalendarView = memo(function CalendarView({
  base,
  circles,
  colors,
  userId,
  period,
  today,
  items,
  isBusy,
  setDialog,
}: CalendarProps & {
  isBusy: boolean
  /** The state's own setter, which never changes. */
  setDialog: (dialog: Dialog) => void
}) {
  const router = useRouter()
  const { day, range, view } = period
  const days = daysOf(day, range)
  const canAdd = circles.some(({ role }) => canDoTasks(role))
  const add = () => setDialog({ kind: "add", day })
  const show = (change: Partial<CalendarPeriod>) =>
    router.push(calendarPath(base, { ...period, ...change }))
  const step = (count: 1 | -1) => {
    const target = stepDay(day, range, count, today)
    return {
      href: target && calendarPath(base, { ...period, day: target }),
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
          href={calendarPath(base, { ...period, day: today })}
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
          className="mr-auto text-lg font-semibold max-sm:order-first max-sm:w-full sm:px-1"
          aria-live="polite"
        >
          {formatPeriod(days, range)}
        </h2>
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
          onEdit={(ref) => setDialog({ kind: "edit", ref })}
          onRemove={(ref) => setDialog({ kind: "remove", ref })}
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
    </>
  )
})

function DayItems({
  items,
  colors,
  onItem,
}: {
  items: CalendarItem[]
  colors?: Record<string, CircleColor>
  onItem: (item: CalendarItem) => void
}) {
  return items.length ? (
    <div className="flex flex-col gap-1.5">
      {items.map((item) => (
        <ItemChip
          key={item.id}
          item={item}
          colors={colors}
          onPress={onItem}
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

function ItemDetails({
  item: { title, day, note, kind, circle, event, href },
  isAll,
  userId,
  onClose,
  onEdit,
  onRemove,
}: {
  item: CalendarItem
  isAll: boolean
  userId: string
  onClose: () => void
  onEdit: (ref: EventRef) => void
  onRemove: (ref: EventRef) => void
}) {
  const ref = circle && event && { circle, event }
  return (
    <ResponsiveDialog
      isOpen
      onOpenChange={onClose}
      title={title}
      description={formatLongDay(day)}
      footer={
        <>
          {ref && canRemove(ref, userId) ? (
            <Button variant="destructive" onPress={() => onRemove(ref)}>
              Buang
            </Button>
          ) : null}
          {ref && canDoTasks(ref.circle.role) ? (
            <Button variant="outline" onPress={() => onEdit(ref)}>
              Sunting
            </Button>
          ) : null}
          {href ? <LinkButton href={href}>Buka</LinkButton> : null}
          {!href && (!ref || !canDoTasks(ref.circle.role)) ? (
            <Button variant="outline" onPress={onClose}>
              Tutup
            </Button>
          ) : null}
        </>
      }
    >
      <div className="space-y-1.5 text-sm">
        <p className="wrap-break-word">{note}</p>
        <p className="flex items-center gap-1.5 text-muted-foreground">
          <KindIcon kind={kind} />
          {KINDS[kind].label}
          {isAll ? ` dari ${circle?.name ?? "akaun anda sendiri"}` : null}
        </p>
      </div>
    </ResponsiveDialog>
  )
}

/** What the colours stand for. Those of circles are picked here too. */
function Legend({
  circles,
  colors,
}: {
  circles: Circle[]
  colors?: Record<string, CircleColor>
}) {
  return (
    <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      {colors
        ? circles.map((circle) => (
            <li key={circle.id}>
              <CircleColorPicker
                circle={circle}
                color={colors[circle.id]}
                label={circle.name}
                variant="ghost"
              />
            </li>
          ))
        : Object.values(KINDS).map(({ label, color }) => (
            <li key={label} className="flex items-center gap-1.5">
              <span className={cn("size-2 rounded-full", COLORS[color].dot)} />
              {label}
            </li>
          ))}
    </ul>
  )
}

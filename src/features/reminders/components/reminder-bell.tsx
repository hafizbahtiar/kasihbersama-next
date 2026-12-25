"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { BellIcon, CircleCheckIcon } from "lucide-react"
import { Dialog } from "react-aria-components"

import { KINDS } from "@/features/calendar/lib/kinds"
import { COLORS } from "@/features/circles/lib/colors"
import { Button, LinkButton } from "@/shared/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/shared/components/ui/drawer"
import {
  Popover,
  PopoverTitle,
  PopoverTrigger,
} from "@/shared/components/ui/popover"
import { useIsMobile } from "@/shared/hooks/use-mobile"
import { cn } from "@/shared/lib/utils"

import { urgentCount } from "../lib/reminders"
import type { Reminder, ReminderGroup } from "../types/reminder"

const TITLE = "Peringatan"
const GROUPS: { id: ReminderGroup; title: string }[] = [
  { id: "late", title: "Lewat" },
  { id: "today", title: "Hari ini" },
  { id: "soon", title: "Akan datang" },
]
const STALE_MS = 5 * 60_000

export function ReminderBell({
  reminders,
  asOf,
  staleIn,
}: {
  reminders: Reminder[]
  /** When they were gathered. Only tells one gathering from the next. */
  asOf: number
  /** Milliseconds from then until the day is over in Malaysia. */
  staleIn: number
}) {
  const [isOpen, setIsOpen] = useState(false)
  const isMobile = useIsMobile()
  const router = useRouter()

  // The page stays open into the next day, or someone comes back to it. Measured
  // with this device's clock alone, which may not agree with ours.
  useEffect(() => {
    const shownAt = Date.now()
    const refresh = () => {
      if (!document.hidden && Date.now() - shownAt > STALE_MS) {
        router.refresh()
      }
    }
    const nextDay = setTimeout(() => router.refresh(), staleIn + 5_000)
    document.addEventListener("visibilitychange", refresh)
    return () => {
      clearTimeout(nextDay)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [asOf, staleIn, router])

  const count = urgentCount(reminders)
  const bell = (
    <Button
      variant="ghost"
      size="icon"
      className="relative rounded-full"
      aria-label={count ? `${TITLE}, ${count} lewat atau hari ini` : TITLE}
      onPress={isMobile ? () => setIsOpen(true) : undefined}
    >
      <BellIcon />
      {count ? (
        <span className="absolute -top-0.5 -right-0.5 min-w-4.5 rounded-full bg-red-600 px-1 text-center text-[0.6875rem] leading-4.5 font-medium text-white tabular-nums">
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </Button>
  )
  const list = (
    <ReminderList reminders={reminders} onOpen={() => setIsOpen(false)} />
  )

  return isMobile ? (
    <>
      {bell}
      <Drawer open={isOpen} onOpenChange={setIsOpen} showSwipeHandle>
        <DrawerContent>
          <DrawerHeader className="group-data-[swipe-axis=y]/drawer-popup:text-left">
            <DrawerTitle>{TITLE}</DrawerTitle>
          </DrawerHeader>
          <div className="min-h-0 flex-1 overflow-y-auto pb-4">{list}</div>
        </DrawerContent>
      </Drawer>
    </>
  ) : (
    <PopoverTrigger isOpen={isOpen} onOpenChange={setIsOpen}>
      {bell}
      <Popover placement="bottom end" className="w-95 gap-0 rounded-xl p-0">
        <Dialog className="flex min-h-0 flex-col outline-none">
          <PopoverTitle slot="title" className="px-4 pt-3.5 text-base">
            {TITLE}
          </PopoverTitle>
          <div className="min-h-0 flex-1 overflow-y-auto pb-2">{list}</div>
        </Dialog>
      </Popover>
    </PopoverTrigger>
  )
}

function ReminderList({
  reminders,
  onOpen,
}: {
  reminders: Reminder[]
  onOpen: () => void
}) {
  if (!reminders.length) {
    return (
      <div className="flex flex-col items-center px-6 py-9 text-center text-sm">
        <CircleCheckIcon aria-hidden className="size-6 text-brand" />
        <p className="mt-2 font-medium">Tiada apa-apa yang perlu dibuat</p>
        <p className="mt-1 text-balance text-muted-foreground">
          Tugasan, bil, e-Invois, acara dan tarikh kenderaan muncul di sini
          apabila hampir tiba.
        </p>
      </div>
    )
  }
  return GROUPS.map(({ id, title }) => {
    const items = reminders.filter(({ group }) => group === id)
    return items.length ? (
      <section key={id} aria-label={title}>
        <h3 className="px-4 pt-3.5 pb-1 text-xs font-medium text-muted-foreground">
          {title}
        </h3>
        <ul>
          {items.map((item) => (
            <li key={item.id}>
              <ReminderRow item={item} onOpen={onOpen} />
            </li>
          ))}
        </ul>
      </section>
    ) : null
  })
}

function ReminderRow({
  item: { kind, title, place, color, when, amount, group, href },
  onOpen,
}: {
  item: Reminder
  onOpen: () => void
}) {
  const { icon: Icon, label } = KINDS[kind]
  return (
    <LinkButton
      href={href}
      variant="ghost"
      onPress={onOpen}
      className="h-auto w-full items-start justify-start gap-3 rounded-none px-4 py-2 text-left font-normal whitespace-normal focus-visible:ring-inset"
    >
      <Icon
        aria-label={label}
        className="mt-px size-4.5 text-muted-foreground"
      />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 font-medium wrap-anywhere">{title}</span>
        <span className="flex items-center gap-1.5 text-muted-foreground">
          {color ? (
            <span
              className={cn(
                "size-1.75 shrink-0 rounded-full",
                COLORS[color].dot
              )}
            />
          ) : null}
          <span className="truncate">{place}</span>
        </span>
      </span>
      <span
        className={cn(
          "shrink-0 text-right",
          group === "late"
            ? "font-medium text-destructive"
            : "text-muted-foreground"
        )}
      >
        {when}
        {amount ? (
          <span className="block font-normal text-muted-foreground tabular-nums">
            {amount}
          </span>
        ) : null}
      </span>
    </LinkButton>
  )
}

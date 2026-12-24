"use client"

import { useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"

import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { useQuickAction } from "@/shared/hooks/use-quick-action"

import type { CircleColor } from "@/features/circles/types/circle"
import type { CalendarItem, EventRef } from "../types/calendar"
import { CalendarTable } from "./calendar-table"
import { ItemDetails } from "./item-details"
import { EventForm, RemoveEvent } from "./event-dialogs"

/** For the overview of a circle, and with `colors` of them all. */
export function UpcomingEvents({
  colors,
  userId,
  items,
  summary,
}: {
  colors?: Record<string, CircleColor>
  userId: string
  items: CalendarItem[]
  summary: ReactNode
}) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [opened, setOpened] = useState<CalendarItem>()
  const [editing, setEditing] = useState<EventRef[]>()
  const [removing, setRemoving] = useState<EventRef[]>()

  return (
    <div>
      <CalendarTable
        colors={colors}
        userId={userId}
        items={items}
        summary={summary}
        isBusy={isBusy}
        onOpen={setOpened}
        onEdit={setEditing}
        onRemove={setRemoving}
      />
      <DialogPresence>
        {opened ? (
          <ItemDetails
            item={opened}
            userId={userId}
            onClose={() => setOpened(undefined)}
            onEdit={(refs) => {
              setOpened(undefined)
              setEditing(refs)
            }}
            onRemove={(refs) => {
              setOpened(undefined)
              setRemoving(refs)
            }}
          />
        ) : null}
      </DialogPresence>
      <DialogPresence>
        {editing ? (
          <EventForm
            day={editing[0].event.day}
            editing={editing}
            onSaved={() => router.refresh()}
            onClose={() => setEditing(undefined)}
          />
        ) : null}
      </DialogPresence>
      <DialogPresence>
        {removing ? (
          <RemoveEvent
            removing={removing}
            run={run}
            onClose={() => setRemoving(undefined)}
          />
        ) : null}
      </DialogPresence>
    </div>
  )
}

"use client"

import { useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"

import type { Circle } from "@/features/circles/types/circle"
import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { useQuickAction } from "@/shared/hooks/use-quick-action"

import type { CalendarItem } from "../types/calendar"
import { CalendarTable } from "./calendar-table"
import { EventForm, RemoveEvent, type EventRef } from "./event-dialogs"

/** For the overview of a circle. */
export function UpcomingEvents({
  circle,
  userId,
  items,
  summary,
}: {
  circle: Circle
  userId: string
  items: CalendarItem[]
  summary: ReactNode
}) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [editing, setEditing] = useState<EventRef>()
  const [removing, setRemoving] = useState<EventRef>()

  return (
    <div>
      <CalendarTable
        userId={userId}
        items={items}
        summary={summary}
        isBusy={isBusy}
        onEdit={setEditing}
        onRemove={setRemoving}
      />
      <DialogPresence>
        {editing ? (
          <EventForm
            writable={[circle]}
            day={editing.event.day}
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

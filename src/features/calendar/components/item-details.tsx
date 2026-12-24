"use client"

import { ResponsiveDialog } from "@/shared/components/dialog/responsive-dialog"
import { Button, LinkButton } from "@/shared/components/ui/button"

import { formatLongDay, ownerLabel } from "../lib/calendar"
import { canEdit, canRemove } from "../lib/event-rights"
import { typeOf } from "../lib/kinds"
import type { CalendarItem, EventRef } from "../types/calendar"
import { TypeIcon } from "./item-chip"

export function ItemDetails({
  item,
  userId,
  onClose,
  onEdit,
  onRemove,
}: {
  item: CalendarItem
  userId: string
  onClose: () => void
  onEdit: (refs: EventRef[]) => void
  onRemove: (refs: EventRef[]) => void
}) {
  const { title, day, note, refs = [], href } = item
  const notes = refs[0]?.event.notes
  const editable = refs.filter(canEdit)
  const removable = refs.filter((ref) => canRemove(ref, userId))
  return (
    <ResponsiveDialog
      isOpen
      onOpenChange={onClose}
      title={title}
      description={formatLongDay(day)}
      footer={
        <>
          {removable.length ? (
            <Button variant="destructive" onPress={() => onRemove(removable)}>
              Buang
            </Button>
          ) : null}
          {editable.length ? (
            <Button variant="outline" onPress={() => onEdit(editable)}>
              Sunting
            </Button>
          ) : null}
          {href ? <LinkButton href={href}>Buka</LinkButton> : null}
          {!href && !editable.length ? (
            <Button variant="outline" onPress={onClose}>
              Tutup
            </Button>
          ) : null}
        </>
      }
    >
      <div className="space-y-1.5 text-sm">
        <p className="wrap-break-word">{note}</p>
        {notes ? (
          <p className="wrap-anywhere whitespace-pre-line">{notes}</p>
        ) : null}
        <p className="flex items-center gap-1.5 text-muted-foreground">
          <TypeIcon item={item} />
          <span className="min-w-0 wrap-anywhere">
            {typeOf(item).label}: {ownerLabel(item)}
          </span>
        </p>
      </div>
    </ResponsiveDialog>
  )
}

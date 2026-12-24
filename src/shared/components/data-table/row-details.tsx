"use client"

import type { ReactNode } from "react"

import { ResponsiveDialog } from "@/shared/components/dialog/responsive-dialog"
import { CloseDetailsContext } from "./table-actions"

export type OpenedRow = {
  title: string
  fields: { id: string; label: string; value: ReactNode }[]
  actions?: ReactNode
}

/** Every column of one row, in full, for records without a page of their own. */
export function RowDetails({
  row: { title, fields, actions },
  onClose,
}: {
  row: OpenedRow
  onClose: () => void
}) {
  return (
    <CloseDetailsContext value={onClose}>
      <ResponsiveDialog
        isOpen
        onOpenChange={onClose}
        title={title}
        footer={actions}
      >
        {/* The cells shorten long text to fit a table. Here is room for it. */}
        <dl className="space-y-3 text-sm **:max-w-none [&_.line-clamp-1]:line-clamp-none [&_.truncate]:wrap-break-word [&_.truncate]:whitespace-normal">
          {fields.map(({ id, label, value }) => (
            <div key={id}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </ResponsiveDialog>
    </CloseDetailsContext>
  )
}

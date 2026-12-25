"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { SparklesIcon } from "lucide-react"

import {
  AI_PROVIDERS,
  AI_USES,
  modelsFor,
  type AiProvider,
  type AiSetting,
  type AiUse,
} from "@/infrastructure/ai/models"
import { CellText } from "@/shared/components/data-table/cell-text"
import {
  createDataTableColumnHelper,
  DataTable,
} from "@/shared/components/data-table/data-table"
import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { StatusChip } from "@/shared/components/feedback/status-chip"

import { reasoningLabel } from "../lib/ai"
import { ActiveChip, activeStatus } from "./active-chip"
import { AiSettingForm } from "./ai-setting-form"

type Row = AiSetting & { use: AiUse }

const helper = createDataTableColumnHelper<Row>()

/** Which model answers each use of AI. `ready` are the providers with a key. */
export function AiSettingsTable({
  rows,
  ready,
}: {
  rows: Row[]
  ready: AiProvider[]
}) {
  const router = useRouter()
  const [editing, setEditing] = useState<Row>()

  const columns = helper.columns([
    helper.accessor(({ use }) => AI_USES[use].title, {
      id: "use",
      header: "Ciri",
      cell: ({ getValue, row }) => (
        <span>
          <CellText>{getValue()}</CellText>
          {AI_USES[row.original.use].needsImages ? (
            <span className="text-sm text-muted-foreground">
              Perlu model yang membaca gambar
            </span>
          ) : null}
        </span>
      ),
    }),
    helper.accessor(
      ({ use, provider, model }) =>
        modelsFor(use, provider).find(({ id }) => id === model)?.name ?? model,
      { id: "model", header: "Model" }
    ),
    helper.accessor(({ reasoning }) => reasoningLabel(reasoning), {
      id: "reasoning",
      header: "Tahap berfikir",
    }),
    helper.accessor(activeStatus, {
      id: "status",
      header: "Status",
      cell: ({ getValue }) => <ActiveChip status={getValue()} />,
    }),
  ])

  return (
    <>
      <ul className="space-y-2">
        {Object.entries(AI_PROVIDERS).map(([id, { name }]) => (
          <li key={id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium">{name}</span>
            {ready.includes(id as AiProvider) ? (
              <StatusChip tone="positive" label="Kunci sudah ditetapkan" />
            ) : (
              <StatusChip tone="attention" label="Belum ada kunci" />
            )}
          </li>
        ))}
      </ul>
      <DataTable
        columns={columns}
        data={rows}
        getRowId={(row) => row.use}
        onRowOpen={setEditing}
        showColumnToggle={false}
        emptyIcon={<SparklesIcon />}
        emptyTitle="Belum ada ciri AI"
        emptyDescription="Ciri yang menggunakan AI muncul di sini."
      />
      <DialogPresence>
        {editing ? (
          <AiSettingForm
            use={editing.use}
            setting={editing}
            onClose={() => setEditing(undefined)}
            onSaved={() => {
              setEditing(undefined)
              router.refresh()
            }}
          />
        ) : null}
      </DialogPresence>
    </>
  )
}

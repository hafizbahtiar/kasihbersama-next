"use client"

import { useState } from "react"

import { StatusChip } from "@/shared/components/feedback/status-chip"
import { Button } from "@/shared/components/ui/button"

type DemoTask = { title: string; forWhom: string; assignee?: string }

const EXAMPLE: DemoTask[] = [
  {
    title: "Bayar bil elektrik",
    forWhom: "seluruh keluarga",
    assignee: "Along",
  },
  { title: "Hantar mak ke klinik", forWhom: "Mak" },
  {
    title: "Hantar kereta ke bengkel",
    forWhom: "seluruh keluarga",
    assignee: "Achik",
  },
  { title: "Beli barang dapur", forWhom: "seluruh keluarga" },
]

/** Taking a task shows what the app is for. */
export function TaskDemo() {
  const [tasks, setTasks] = useState(EXAMPLE)
  const openCount = tasks.filter((task) => !task.assignee).length

  function take(title: string) {
    setTasks((current) =>
      current.map((task) =>
        task.title === title ? { ...task, assignee: "Anda" } : task
      )
    )
  }

  return (
    <>
      <h2 className="text-lg font-semibold">Tugasan esok</h2>
      <p role="status" className="mt-1 text-sm text-muted-foreground">
        {openCount
          ? `${openCount} tugasan belum ada orang`
          : "Semua tugasan sudah ada orang"}
      </p>
      <ul className="mt-4 divide-y">
        {tasks.map(({ title, forWhom, assignee }) => (
          <li
            key={title}
            className="flex min-h-14 items-center justify-between gap-4 py-2"
          >
            <div>
              <p className="font-medium">{title}</p>
              <p className="text-sm text-muted-foreground">Untuk {forWhom}</p>
            </div>
            {assignee ? (
              <StatusChip
                tone={assignee === "Anda" ? "positive" : "neutral"}
                label={assignee}
              />
            ) : (
              <Button
                size="lg"
                variant="outline"
                aria-label={`Saya buat: ${title}`}
                onPress={() => take(title)}
              >
                Saya buat
              </Button>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}

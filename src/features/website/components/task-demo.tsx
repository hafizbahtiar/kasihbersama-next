"use client"

import { useState } from "react"

import { StatusChip } from "@/shared/components/feedback/status-chip"
import { Button } from "@/shared/components/ui/button"

type DemoTask = { title: string; when: string; assignee?: string }

const EXAMPLE: DemoTask[] = [
  { title: "Beri ubat darah tinggi", when: "8:00 pagi", assignee: "Along" },
  { title: "Hantar mak ke klinik", when: "10:30 pagi" },
  { title: "Ambil ubat di farmasi", when: "Selepas klinik", assignee: "Achik" },
  { title: "Temankan mak malam", when: "Dari 9:00 malam" },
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
        {tasks.map(({ title, when, assignee }) => (
          <li
            key={title}
            className="flex min-h-14 items-center justify-between gap-4 py-2"
          >
            <div>
              <p className="font-medium">{title}</p>
              <p className="text-sm text-muted-foreground">{when}</p>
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

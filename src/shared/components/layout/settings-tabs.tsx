"use client"

import type { ReactNode } from "react"
import { usePathname, useSearchParams } from "next/navigation"

import { useFormGuards } from "@/shared/components/providers/form-guard-provider"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/shared/components/ui/tabs"

type SettingsTab = { id: string; title: string; content: ReactNode }

/** The open tab is in the address, so a reload or a link opens the same one. */
export function SettingsTabs({
  label,
  tabs,
}: {
  label: string
  tabs: SettingsTab[]
}) {
  const pathname = usePathname()
  const query = useSearchParams()
  const wanted = query.get("tab")
  const { leavePage } = useFormGuards()

  return (
    <Tabs
      className="gap-6"
      selectedKey={(tabs.find(({ id }) => id === wanted) ?? tabs[0]).id}
      onSelectionChange={(id) =>
        // Another tab closes this one, with anything typed in it.
        leavePage(() => {
          // The rest stays, such as the month that is shown.
          const next = new URLSearchParams(query)
          next.set("tab", String(id))
          window.history.replaceState(null, "", `${pathname}?${next}`)
        })
      }
    >
      <TabsList
        aria-label={label}
        className="max-w-full justify-start overflow-x-auto"
      >
        {tabs.map(({ id, title }) => (
          <TabsTrigger key={id} id={id} className="px-2 sm:px-3">
            {/* A business can have a long name. */}
            <span className="max-w-44 truncate">{title}</span>
          </TabsTrigger>
        ))}
      </TabsList>
      {tabs.map(({ id, content }) => (
        <TabsContent key={id} id={id} className="space-y-6">
          {content}
        </TabsContent>
      ))}
    </Tabs>
  )
}

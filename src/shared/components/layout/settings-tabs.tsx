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
  const wanted = useSearchParams().get("tab")
  const { leavePage } = useFormGuards()

  return (
    <Tabs
      className="gap-6"
      selectedKey={(tabs.find(({ id }) => id === wanted) ?? tabs[0]).id}
      onSelectionChange={(id) =>
        // Another tab closes this one, with anything typed in it.
        leavePage(() =>
          window.history.replaceState(null, "", `${pathname}?tab=${id}`)
        )
      }
    >
      <TabsList aria-label={label}>
        {tabs.map(({ id, title }) => (
          <TabsTrigger key={id} id={id} className="px-2 sm:px-3">
            {title}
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

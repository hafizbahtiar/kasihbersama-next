import type { ReactNode } from "react"

import { AriaRouterProvider } from "@/shared/components/providers/aria-router-provider"
import { ThemeProvider } from "@/shared/components/providers/theme-provider"
import { I18nProvider } from "@/shared/components/ui/direction"
import { Toaster } from "@/shared/components/ui/sonner"

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <AriaRouterProvider>
        <I18nProvider locale="ms-MY">
          {children}
          <Toaster />
        </I18nProvider>
      </AriaRouterProvider>
    </ThemeProvider>
  )
}

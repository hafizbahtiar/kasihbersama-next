import type { ReactNode } from "react"

import { AriaRouterProvider } from "@/shared/components/providers/aria-router-provider"
import { FormGuardProvider } from "@/shared/components/providers/form-guard-provider"
import { ThemeProvider } from "@/shared/components/providers/theme-provider"
import { I18nProvider } from "@/shared/components/ui/direction"
import { Toaster } from "@/shared/components/ui/sonner"

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <I18nProvider locale="ms-MY">
        <FormGuardProvider>
          <AriaRouterProvider>{children}</AriaRouterProvider>
          <Toaster />
        </FormGuardProvider>
      </I18nProvider>
    </ThemeProvider>
  )
}

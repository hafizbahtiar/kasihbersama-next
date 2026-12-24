"use client"

import { MoonIcon, SunIcon } from "lucide-react"

import { useTheme } from "@/shared/components/providers/theme-provider"
import { Button } from "@/shared/components/ui/button"

export function ThemeButton() {
  const { resolvedTheme, setTheme } = useTheme()
  const isDark = resolvedTheme === "dark"

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={isDark ? "Mod terang" : "Mod gelap"}
      onPress={() => setTheme(isDark ? "light" : "dark")}
    >
      {/* Chosen in CSS, so the icon is right before the page is interactive. */}
      <MoonIcon className="dark:hidden" />
      <SunIcon className="not-dark:hidden" />
    </Button>
  )
}

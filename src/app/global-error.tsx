"use client"

import { LoadError } from "@/shared/components/feedback/load-error"

import "./globals.css"

/** Replaces the whole page, so it brings its own `<html>`. */
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="ms" className="font-sans antialiased">
      <body className="flex min-h-dvh flex-col">
        <LoadError onRetry={retry} />
      </body>
    </html>
  )
}

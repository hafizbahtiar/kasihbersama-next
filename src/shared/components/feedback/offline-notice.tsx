"use client"

import { useOffline } from "next/offline"
import { WifiOffIcon } from "lucide-react"

/** Next.js keeps what was pressed meanwhile, and sends it once back online. */
export function OfflineNotice() {
  const isOffline = useOffline()

  return (
    // Always there, or a screen reader would not announce what appears in it.
    <div role="status">
      {isOffline ? (
        <p className="flex items-center justify-center gap-2 bg-muted px-4 py-2 text-sm">
          <WifiOffIcon aria-hidden className="size-4 shrink-0" />
          Tiada sambungan. Perubahan disimpan apabila talian kembali, jadi
          jangan tutup halaman ini.
        </p>
      ) : null}
    </div>
  )
}

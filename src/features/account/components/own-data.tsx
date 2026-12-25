"use client"

import { DownloadIcon } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import { Card, CardContent } from "@/shared/components/ui/card"

export function OwnData() {
  return (
    <Card>
      <CardContent className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <p className="min-w-0 flex-1 basis-64 text-muted-foreground">
          Satu fail yang dibuka dalam mana-mana pelayar. Ia mengandungi nombor
          pengenalan dan gambar anda, jadi simpan dengan selamat.
        </p>
        <Button
          variant="outline"
          size="sm"
          // Not a page, so Next.js must not fetch it as one.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          onPress={() => window.location.assign("/my-data")}
        >
          <DownloadIcon />
          Muat turun
        </Button>
      </CardContent>
    </Card>
  )
}

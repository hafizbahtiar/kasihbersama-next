"use client"

import { ResponsiveDialog } from "@/shared/components/dialog/responsive-dialog"
import { Button } from "@/shared/components/ui/button"
import { Spinner } from "@/shared/components/ui/spinner"

/** Shown while AI reads the picture at `url`. */
export function ScanDialog({
  url,
  onCancel,
}: {
  url: string
  onCancel: () => void
}) {
  return (
    <ResponsiveDialog
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onCancel()
        }
      }}
      title="Membaca resit"
      description="Borang diisi sendiri apabila selesai."
      className="sm:max-w-sm"
      footer={
        <Button variant="outline" onPress={onCancel}>
          Batal
        </Button>
      }
    >
      <div className="flex justify-center rounded-lg bg-muted p-3">
        <div className="relative overflow-hidden rounded-md">
          {/* A picture on this device: nothing to load or resize. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" className="max-h-[50dvh] max-w-full" />
          <div
            aria-hidden
            className="absolute inset-0 animate-scan border-b-2 border-emerald-500 bg-linear-to-t from-emerald-500/35 to-transparent to-30% motion-reduce:hidden"
          />
        </div>
      </div>
      <p
        role="status"
        className="mt-4 flex items-center justify-center gap-2 text-sm text-muted-foreground"
      >
        <Spinner aria-hidden />
        AI sedang membaca jumlah, barang dan cukai.
      </p>
    </ResponsiveDialog>
  )
}

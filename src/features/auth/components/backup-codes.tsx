"use client"

import { toast } from "sonner"

import { Button } from "@/shared/components/ui/button"

export function BackupCodes({ codes }: { codes: string[] }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(codes.join("\n"))
      toast.success("Kod sandaran disalin.")
    } catch {
      toast.error("Tidak dapat menyalin. Pilih dan salin kod itu sendiri.")
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Gunakannya jika telefon anda hilang. Setiap kod sekali sahaja, dan
        senarai ini tidak dipaparkan lagi.
      </p>
      <ul className="space-y-1 font-mono text-sm">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <Button variant="outline" onPress={() => void copy()}>
        Salin kod sandaran
      </Button>
    </div>
  )
}

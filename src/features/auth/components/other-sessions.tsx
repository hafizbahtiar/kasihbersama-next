"use client"

import { useState } from "react"

import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent } from "@/shared/components/ui/card"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"

import { endOtherSessionsAction } from "../actions/auth-actions"

export function OtherSessions({ count }: { count: number }) {
  const { run, isBusy } = useQuickAction()
  const [isOpen, setIsOpen] = useState(false)

  return (
    <Card>
      <CardContent className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <p className="text-muted-foreground">
          {count ? `Ada ${count} log masuk lain.` : "Tiada. Hanya pelayar ini."}
        </p>
        {count ? (
          <Button
            variant="destructive"
            size="sm"
            isDisabled={isBusy}
            onPress={() => setIsOpen(true)}
          >
            Log keluar di tempat lain
          </Button>
        ) : null}
        <ConfirmDialog
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          title="Log keluar di tempat lain?"
          description="Semua pelayar dan peranti lain perlu log masuk semula. Anda kekal log masuk di sini. Jika anda rasa orang lain tahu kata laluan anda, tukar kata laluan juga."
          confirmLabel="Log keluar"
          variant="destructive"
          onConfirm={() =>
            void run(
              () => unwrap(endOtherSessionsAction()),
              "Tempat lain sudah dilog keluar."
            )
          }
        />
      </CardContent>
    </Card>
  )
}

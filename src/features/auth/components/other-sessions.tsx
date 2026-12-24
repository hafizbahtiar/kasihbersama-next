"use client"

import { useState } from "react"

import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import { Button } from "@/shared/components/ui/button"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"

import { endOtherSessionsAction } from "../actions/auth-actions"

export function OtherSessions({ count }: { count: number }) {
  const { run, isBusy } = useQuickAction()
  const [isOpen, setIsOpen] = useState(false)

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p className="text-sm text-muted-foreground">
        Akaun ini juga log masuk di {count} pelayar atau peranti lain.
      </p>
      <Button
        variant="destructive"
        size="sm"
        isDisabled={isBusy}
        onPress={() => setIsOpen(true)}
      >
        Log keluar di tempat lain
      </Button>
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
    </div>
  )
}

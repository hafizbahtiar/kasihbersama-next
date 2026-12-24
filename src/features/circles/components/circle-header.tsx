"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import { BackButton } from "@/shared/components/navigation/back-button"
import { Button } from "@/shared/components/ui/button"
import { unwrap } from "@/shared/lib/action-result"

import {
  deleteCircleAction,
  leaveCircleAction,
  renameCircleAction,
} from "../actions/circle-actions"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from "../lib/labels"
import type { Circle } from "../types/circle"
import { CircleNameField } from "./circle-name-field"
import { FormDialog } from "@/shared/components/dialog/form-dialog"

export function CircleHeader({ circle }: { circle: Circle }) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [isRenaming, setIsRenaming] = useState(false)
  const [isEnding, setIsEnding] = useState(false)
  const isOwner = circle.role === "owner"

  return (
    <header className="space-y-4">
      <BackButton href="/home" />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            {circle.name}
          </h1>
          <p className="text-muted-foreground">
            Anda {ROLE_LABELS[circle.role].toLowerCase()}.{" "}
            {ROLE_DESCRIPTIONS[circle.role]}
          </p>
        </div>
        <div className="flex gap-2">
          {isOwner ? (
            <Button variant="outline" onPress={() => setIsRenaming(true)}>
              Tukar nama
            </Button>
          ) : null}
          <Button
            variant="destructive"
            isDisabled={isBusy}
            onPress={() => setIsEnding(true)}
          >
            {isOwner ? "Padam circle" : "Keluar"}
          </Button>
        </div>
      </div>
      {isRenaming ? (
        <FormDialog
          title="Tukar nama circle"
          description="Semua ahli melihat nama baharu."
          submitLabel="Simpan"
          errorTitle="Nama tidak ditukar"
          onClose={() => setIsRenaming(false)}
          onSubmit={async (form) => {
            await unwrap(
              renameCircleAction(circle.id, String(form.get("name")))
            )
            setIsRenaming(false)
            router.refresh()
          }}
        >
          <CircleNameField defaultValue={circle.name} />
        </FormDialog>
      ) : null}
      <ConfirmDialog
        isOpen={isEnding}
        onOpenChange={setIsEnding}
        title={
          isOwner ? `Padam ${circle.name}?` : `Keluar dari ${circle.name}?`
        }
        description={
          isOwner
            ? "Semua ahli, termasuk anda, tidak lagi boleh membukanya. Anda tidak boleh memulihkannya sendiri."
            : "Anda perlu dijemput semula untuk membukanya."
        }
        confirmLabel={isOwner ? "Padam" : "Keluar"}
        variant="destructive"
        onConfirm={() =>
          void (isOwner
            ? run(
                () => unwrap(deleteCircleAction(circle.id)),
                "Circle dipadam.",
                "/home"
              )
            : run(
                () => unwrap(leaveCircleAction(circle.id)),
                "Anda sudah keluar.",
                "/home"
              ))
        }
      />
    </header>
  )
}

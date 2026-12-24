"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import { Button } from "@/shared/components/ui/button"
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card"
import { unwrap } from "@/shared/lib/action-result"

import {
  deleteCircleAction,
  leaveCircleAction,
  renameCircleAction,
} from "../actions/circle-actions"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { COLORS } from "../lib/colors"
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from "../lib/labels"
import type { Circle, CircleColor } from "../types/circle"
import { CircleColorPicker } from "./circle-color-picker"
import { CircleNameField } from "./circle-name-field"
import { FormDialog } from "@/shared/components/dialog/form-dialog"

export function CircleSettings({
  circle,
  color,
}: {
  circle: Circle
  color: CircleColor
}) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [isRenaming, setIsRenaming] = useState(false)
  const [isEnding, setIsEnding] = useState(false)
  const isOwner = circle.role === "owner"
  const ending = isOwner
    ? "Semua ahli, termasuk anda, tidak lagi boleh membukanya. Anda tidak boleh memulihkannya sendiri."
    : "Anda perlu dijemput semula untuk membukanya."

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Nama circle</CardTitle>
          <CardDescription className="wrap-break-word">
            {circle.name}
          </CardDescription>
          {isOwner ? (
            <CardAction>
              <Button variant="outline" onPress={() => setIsRenaming(true)}>
                Tukar nama
              </Button>
            </CardAction>
          ) : null}
        </CardHeader>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Warna</CardTitle>
          <CardDescription>
            Menanda circle ini dalam Kalendar saya. Setiap ahli memilih warna
            sendiri.
          </CardDescription>
          <CardAction>
            <CircleColorPicker
              circle={circle}
              color={color}
              label={COLORS[color].label}
            />
          </CardAction>
        </CardHeader>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Peranan anda: {ROLE_LABELS[circle.role]}</CardTitle>
          <CardDescription>{ROLE_DESCRIPTIONS[circle.role]}</CardDescription>
        </CardHeader>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>
            {isOwner ? "Padam circle" : "Keluar dari circle"}
          </CardTitle>
          <CardDescription>{ending}</CardDescription>
          <CardAction>
            <Button
              variant="destructive"
              isDisabled={isBusy}
              onPress={() => setIsEnding(true)}
            >
              {isOwner ? "Padam circle" : "Keluar"}
            </Button>
          </CardAction>
        </CardHeader>
      </Card>
      <DialogPresence>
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
      </DialogPresence>
      <ConfirmDialog
        isOpen={isEnding}
        onOpenChange={setIsEnding}
        title={
          isOwner ? `Padam ${circle.name}?` : `Keluar dari ${circle.name}?`
        }
        description={ending}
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
    </>
  )
}

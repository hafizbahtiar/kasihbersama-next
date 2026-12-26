"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { ProofFields, readProof } from "@/features/auth/components/proof-fields"
import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import { IconPicker } from "@/shared/components/form/icon-picker"
import { TextField } from "@/shared/components/form/text-field"
import { SettingsSection } from "@/shared/components/layout/settings-section"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent } from "@/shared/components/ui/card"
import { unwrap } from "@/shared/lib/action-result"
import type { IconName } from "@/shared/lib/icon-names"

import {
  deleteCircleAction,
  leaveCircleAction,
  renameCircleAction,
  setCircleIconAction,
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
  icon,
  hasSecondStep,
}: {
  circle: Circle
  color: CircleColor
  icon: IconName
  hasSecondStep: boolean
}) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [isRenaming, setIsRenaming] = useState(false)
  const [isEnding, setIsEnding] = useState(false)
  const isOwner = circle.role === "owner"
  const ending = isOwner
    ? "Semua tugasan, acara, belanja, gambar resit, profil keluarga dan sejarahnya dipadam terus untuk setiap ahli. Tiada sesiapa boleh memulihkannya."
    : "Anda perlu dijemput semula untuk membukanya."

  return (
    <>
      <SettingsSection
        title="Nama circle"
        description="Semua ahli melihat nama ini. Hanya pemilik boleh menukarnya."
      >
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <p className="min-w-0 wrap-break-word">{circle.name}</p>
            {isOwner ? (
              <Button
                variant="outline"
                size="sm"
                onPress={() => setIsRenaming(true)}
              >
                Tukar nama
              </Button>
            ) : null}
          </CardContent>
        </Card>
      </SettingsSection>
      <SettingsSection
        title="Ikon"
        description="Ditunjukkan dalam menu sisi. Setiap ahli memilih ikon sendiri."
      >
        <Card>
          <CardContent>
            <IconPicker
              about={circle.name}
              icon={icon}
              onPick={(picked) =>
                unwrap(setCircleIconAction(circle.id, picked))
              }
            />
          </CardContent>
        </Card>
      </SettingsSection>
      <SettingsSection
        title="Warna"
        description="Menanda circle ini dalam Kalendar saya. Setiap ahli memilih warna sendiri."
      >
        <Card>
          <CardContent>
            <CircleColorPicker
              circle={circle}
              color={color}
              label={COLORS[color].label}
            />
          </CardContent>
        </Card>
      </SettingsSection>
      <SettingsSection
        title="Peranan anda"
        description="Menentukan apa yang anda boleh buat dalam circle ini."
      >
        <Card>
          <CardContent>
            <p>{ROLE_LABELS[circle.role]}</p>
            <p className="text-muted-foreground">
              {ROLE_DESCRIPTIONS[circle.role]}
            </p>
          </CardContent>
        </Card>
      </SettingsSection>
      <SettingsSection
        title={isOwner ? "Padam circle" : "Keluar dari circle"}
        description={ending}
      >
        <Card>
          <CardContent>
            <Button
              variant="destructive"
              size="sm"
              isDisabled={isBusy}
              onPress={() => setIsEnding(true)}
            >
              {isOwner ? "Padam circle" : "Keluar"}
            </Button>
          </CardContent>
        </Card>
      </SettingsSection>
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
      <DialogPresence>
        {isOwner && isEnding ? (
          <FormDialog
            title={`Padam ${circle.name}?`}
            description={ending}
            submitLabel="Padam terus"
            errorTitle="Circle tidak dipadam"
            onClose={() => setIsEnding(false)}
            onSubmit={async (form) => {
              await unwrap(
                deleteCircleAction(
                  circle.id,
                  String(form.get("name")),
                  readProof(form)
                )
              )
              setIsEnding(false)
              toast.success("Circle sudah dipadam terus.")
              router.push("/home")
              router.refresh()
            }}
          >
            <TextField
              label={`Taip "${circle.name}" untuk mengesahkan`}
              name="name"
              required
            />
            <ProofFields hasSecondStep={hasSecondStep} />
          </FormDialog>
        ) : null}
      </DialogPresence>
      <ConfirmDialog
        isOpen={!isOwner && isEnding}
        onOpenChange={setIsEnding}
        title={`Keluar dari ${circle.name}?`}
        description={ending}
        confirmLabel="Keluar"
        variant="destructive"
        onConfirm={() =>
          void run(
            () => unwrap(leaveCircleAction(circle.id)),
            "Anda sudah keluar.",
            "/home"
          )
        }
      />
    </>
  )
}

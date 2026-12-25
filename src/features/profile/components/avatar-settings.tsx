"use client"

import { useRef, useState } from "react"
import { ImageUpIcon, Trash2Icon } from "lucide-react"

import { UserAvatar } from "@/shared/components/avatar/user-avatar"
import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent } from "@/shared/components/ui/card"
import { Input } from "@/shared/components/ui/input"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"
import { makeJpeg } from "@/shared/lib/make-jpeg"

import { removeAvatarAction, saveAvatarAction } from "../actions/avatar-actions"

export function AvatarSettings({
  name,
  avatarId,
}: {
  name: string
  avatarId: string | null
}) {
  const input = useRef<HTMLInputElement>(null)
  const { run, isBusy } = useQuickAction()
  const [isRemoving, setIsRemoving] = useState(false)

  async function save(file: File) {
    const form = new FormData()
    form.set(
      "picture",
      await makeJpeg(file, { size: 512, quality: 0.95, isSquare: true })
    )
    await unwrap(saveAvatarAction(form))
  }

  return (
    <Card>
      <CardContent className="flex flex-wrap items-center gap-4">
        <UserAvatar
          name={name}
          avatarId={avatarId}
          className="size-20 text-2xl"
        />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            isDisabled={isBusy}
            onPress={() => input.current?.click()}
          >
            <ImageUpIcon data-icon="inline-start" />
            {avatarId ? "Tukar gambar" : "Muat naik gambar"}
          </Button>
          {avatarId ? (
            <Button
              variant="destructive"
              isDisabled={isBusy}
              onPress={() => setIsRemoving(true)}
            >
              <Trash2Icon data-icon="inline-start" />
              Buang
            </Button>
          ) : null}
        </div>
        {/* The button opens it. */}
        <Input
          ref={input}
          type="file"
          accept="image/*"
          className="hidden"
          aria-label="Gambar profil"
          onChange={(event) => {
            const file = event.target.files?.[0]
            // So that picking the same one again counts too.
            event.target.value = ""
            if (file) {
              void run(() => save(file), "Gambar profil disimpan.")
            }
          }}
        />
      </CardContent>
      <ConfirmDialog
        isOpen={isRemoving}
        onOpenChange={setIsRemoving}
        title="Buang gambar profil?"
        description="Huruf pertama nama anda dipaparkan semula. Gambar ini dipadam terus."
        confirmLabel="Buang"
        variant="destructive"
        onConfirm={() =>
          void run(() => unwrap(removeAvatarAction()), "Gambar profil dibuang.")
        }
      />
    </Card>
  )
}

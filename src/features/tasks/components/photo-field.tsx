"use client"

import { useRef, useState, type ReactNode } from "react"
import { CameraIcon, XIcon } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"
import { makeJpeg } from "@/shared/lib/make-jpeg"

import { RECEIPT_JPEG } from "../lib/receipt-jpeg"

const KEPT = "kept"
const REMOVED = "removed"

/** The picture of a receipt: from the camera or the phone's pictures. */
export function PhotoField({
  hasPhoto,
  hint,
  children,
}: {
  hasPhoto: boolean
  /** Where the form starts with it: a larger place to press, with this. */
  hint?: string
  /** Shown once there is a picture. */
  children?: ReactNode
}) {
  const input = useRef<HTMLInputElement>(null)
  // The name of a new one, or what happens to the one there is.
  const [state, setState] = useState(hasPhoto ? KEPT : REMOVED)
  const isEmpty = state === REMOVED

  return (
    <Field>
      <FieldLabel>Gambar resit (pilihan)</FieldLabel>
      <div
        className={
          hint && isEmpty
            ? "flex flex-col items-center gap-2 rounded-lg border border-dashed p-5"
            : "flex min-w-0 items-center gap-2"
        }
      >
        <Button
          variant={hint && isEmpty ? "default" : "outline"}
          onPress={() => input.current?.click()}
        >
          <CameraIcon data-icon="inline-start" />
          {isEmpty ? "Tambah gambar" : "Tukar gambar"}
        </Button>
        {isEmpty ? (
          hint ? (
            <FieldDescription>{hint}</FieldDescription>
          ) : null
        ) : (
          <>
            <span
              aria-live="polite"
              className="min-w-0 truncate text-sm text-muted-foreground"
            >
              {state === KEPT ? "Ada gambar" : state}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Buang gambar"
              onPress={() => {
                input.current!.value = ""
                setState(REMOVED)
              }}
            >
              <XIcon />
            </Button>
          </>
        )}
      </div>
      {isEmpty ? null : children}
      {/* The button opens it. */}
      <Input
        ref={input}
        type="file"
        name="photo"
        accept="image/*"
        className="hidden"
        aria-label="Gambar resit"
        onChange={(event) => {
          const file = event.target.files?.[0]
          // Closing the picker empties it: a new one is gone, an old one stays.
          setState(
            file?.name ?? (hasPhoto && state !== REMOVED ? KEPT : REMOVED)
          )
        }}
      />
      {/* So that leaving the form asks first when only the picture changed. */}
      <Input type="hidden" name="photoState" value={state} className="hidden" />
    </Field>
  )
}

/** As `PaymentInput.photo`. */
export async function readPhotoField(form: FormData) {
  const file = form.get("photo")
  if (file instanceof File && file.size) {
    return makeJpeg(file, RECEIPT_JPEG)
  }
  return form.get("photoState") === REMOVED ? null : undefined
}

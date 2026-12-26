"use client"

import { useEffect, useEffectEvent, useRef, useState } from "react"
import { ImageIcon } from "lucide-react"

import { CopyTaxProfile } from "@/features/profile/components/copy-tax-profile"
import { ResponsiveDialog } from "@/shared/components/dialog/responsive-dialog"
import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import { readQrFrom, readQrFromPicture } from "@/shared/lib/read-qr"

import { understandQr } from "../lib/e-invoice-qr"

const OTHER_CODE =
  "Kod QR ini bukan untuk e-Invois. Cari kod lain pada resit atau e-Invois."

/** Calls `onText` for what the camera sees, until the answer is called. */
function watchCamera(
  video: HTMLVideoElement,
  onText: (text: string) => void,
  onProblem: (message: string) => void
) {
  let isOn = true
  let stream: MediaStream | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  const stop = () => {
    isOn = false
    clearTimeout(timer)
    stream?.getTracks().forEach((track) => track.stop())
  }
  const look = () => {
    const text = readQrFrom(video, video.videoWidth, video.videoHeight, 1000)
    if (text) {
      onText(text)
    }
    if (isOn) {
      timer = setTimeout(look, 200)
    }
  }
  async function start() {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment", width: { ideal: 1920 } },
    })
    if (!isOn) {
      // Closed while the browser was still asking.
      stop()
      return
    }
    video.srcObject = stream
    await video.play()
    look()
  }
  start().catch((cause: Error) => {
    if (isOn) {
      stop()
      onProblem(
        cause.name === "NotAllowedError"
          ? "Kamera tidak dibenarkan. Benarkannya dalam tetapan pelayar, atau pilih gambar."
          : "Kamera tidak dapat dibuka. Pilih gambar kod QR itu."
      )
    }
  })
  return stop
}

/** What is in the receipt's own picture. Undefined also when it cannot be opened. */
const readPhoto = async (photoId: string) => {
  const response = await fetch(`/receipts/${photoId}`).catch(() => undefined)
  return response?.ok ? readQrFromPicture(await response.blob()) : undefined
}

/**
 * Looks in the receipt's picture, then through the camera. On its own, because a
 * dialog builds what is in it a moment after it opens.
 */
function Scanner({
  photoId,
  onText,
  onProblem,
}: {
  photoId: string | null
  onText: (text: string) => void
  onProblem: (message: string) => void
}) {
  const [isInPhoto, setIsInPhoto] = useState(Boolean(photoId))
  const video = useRef<HTMLVideoElement>(null)
  const show = useEffectEvent(onText)
  const showProblem = useEffectEvent(onProblem)

  useEffect(() => {
    if (!photoId) {
      return
    }
    let isShown = true
    void readPhoto(photoId).then((text) => {
      if (!isShown) {
        return
      }
      // Any other code in it, such as for paying, is no reason to stop.
      if (text && understandQr(text)) {
        show(text)
      } else {
        setIsInPhoto(false)
      }
    })
    return () => {
      isShown = false
    }
  }, [photoId])

  useEffect(
    () =>
      isInPhoto || !video.current
        ? undefined
        : watchCamera(video.current, show, showProblem),
    [isInPhoto]
  )

  return isInPhoto ? (
    <p role="status" className="py-8 text-center text-sm">
      Mencari kod QR dalam gambar resit...
    </p>
  ) : (
    <video
      ref={video}
      muted
      playsInline
      aria-label="Kamera"
      className="aspect-square w-full rounded-lg bg-muted object-cover"
    />
  )
}

/**
 * Scans the QR code of a receipt or an e-invoice. Everything is read on this
 * device.
 */
export function QrDialog({
  photoId,
  taxProfileId,
  onLhdn,
  onAsked,
  onClose,
}: {
  photoId: string | null
  /** Whose details to offer first. */
  taxProfileId?: string
  /** It was issued: this is its link at LHDN. */
  onLhdn: (link: string) => void
  /** They filled in the shop's form. */
  onAsked: () => void
  onClose: () => void
}) {
  const [shop, setShop] = useState<{ url: string; host: string }>()
  const [problem, setProblem] = useState<string>()
  const file = useRef<HTMLInputElement>(null)
  // The camera sees the same code many times a second.
  const isDone = useRef(false)

  function show(text: string) {
    const found = understandQr(text)
    if (isDone.current) {
      return
    }
    if (!found) {
      setProblem(OTHER_CODE)
      return
    }
    isDone.current = true
    if (found.kind === "lhdn") {
      onLhdn(found.link)
    } else {
      setShop(found)
    }
  }

  async function readFile(picture: File) {
    const text = await readQrFromPicture(picture)
    if (text) {
      show(text)
    } else {
      setProblem("Tiada kod QR yang dapat dibaca dalam gambar itu.")
    }
  }

  return (
    <ResponsiveDialog
      isOpen
      onOpenChange={onClose}
      title={shop ? "Borang kedai" : "Imbas kod QR"}
      description={
        shop
          ? "Kod ini membuka laman di bawah. Teruskan hanya jika ia milik kedai itu."
          : "Halakan kamera pada kod QR di resit atau e-Invois."
      }
      className="sm:max-w-md"
      footer={
        <>
          <Button variant="outline" onPress={onClose}>
            Kembali
          </Button>
          {shop ? (
            <Button variant="outline" onPress={onAsked}>
              Sudah minta
            </Button>
          ) : null}
        </>
      }
    >
      {shop ? (
        <div className="space-y-3">
          <p className="rounded-lg border p-3 font-medium wrap-anywhere">
            {shop.host}
          </p>
          <CopyTaxProfile formHref={shop.url} preferredId={taxProfileId} />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <Scanner photoId={photoId} onText={show} onProblem={setProblem} />
          <p
            aria-live="polite"
            className="text-sm text-muted-foreground empty:hidden"
          >
            {problem}
          </p>
          <Button variant="outline" onPress={() => file.current?.click()}>
            <ImageIcon data-icon="inline-start" />
            Pilih gambar
          </Button>
          <Input
            ref={file}
            type="file"
            accept="image/*"
            aria-label="Gambar kod QR"
            className="hidden"
            onChange={(event) => {
              const [picture] = event.target.files ?? []
              event.target.value = ""
              if (picture) {
                void readFile(picture)
              }
            }}
          />
        </div>
      )}
    </ResponsiveDialog>
  )
}

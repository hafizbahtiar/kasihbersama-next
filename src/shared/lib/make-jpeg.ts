import { AppError } from "./app-error"
import { MAX_JPEG_BYTES } from "./read-jpeg"

/**
 * A picture as a smaller JPEG, made in the browser. Drawing it again also leaves
 * out what a phone hides in it, such as where it was taken. `isSquare` keeps
 * only the middle.
 */
export async function makeJpeg(
  file: File,
  {
    size,
    quality,
    isSquare,
  }: { size: number; quality: number; isSquare?: boolean }
) {
  const picture = await createImageBitmap(file).catch(() => {
    throw new AppError(
      "picture.unreadable",
      "Pelayar ini tidak dapat membuka gambar itu. Cuba gambar JPG atau PNG."
    )
  })
  const side = Math.min(picture.width, picture.height)
  const width = isSquare ? side : picture.width
  const height = isSquare ? side : picture.height
  const scale = Math.min(1, size / Math.max(width, height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const context = canvas.getContext("2d")!
  // JPEG has no transparency, which would turn black.
  context.fillStyle = "#fff"
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.imageSmoothingQuality = "high"
  context.drawImage(
    picture,
    (picture.width - width) / 2,
    (picture.height - height) / 2,
    width,
    height,
    0,
    0,
    canvas.width,
    canvas.height
  )
  picture.close()
  // A busy picture may still be too big to send.
  for (const each of [quality, 0.85, 0.7, 0.5, 0.3]) {
    const small = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", Math.min(each, quality))
    )
    if (small && small.size <= MAX_JPEG_BYTES) {
      return small
    }
  }
  throw new AppError("picture.unreadable", "Gambar itu tidak dapat diproses.")
}

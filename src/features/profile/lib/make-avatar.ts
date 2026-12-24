import { AppError } from "@/shared/lib/app-error"

const SIZE = 512
const QUALITY = 0.95

/**
 * The middle of a picture as a small square JPEG, made in the browser. Drawing
 * it again also leaves out what a phone hides in it, such as where it was taken.
 */
export async function makeAvatar(file: File) {
  const picture = await createImageBitmap(file).catch(() => {
    throw new AppError(
      "avatar.unreadable",
      "Pelayar ini tidak dapat membuka gambar itu. Cuba gambar JPG atau PNG."
    )
  })
  const side = Math.min(picture.width, picture.height)
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = Math.min(side, SIZE)
  const context = canvas.getContext("2d")!
  // JPEG has no transparency, which would turn black.
  context.fillStyle = "#fff"
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.imageSmoothingQuality = "high"
  context.drawImage(
    picture,
    (picture.width - side) / 2,
    (picture.height - side) / 2,
    side,
    side,
    0,
    0,
    canvas.width,
    canvas.height
  )
  picture.close()
  const small = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", QUALITY)
  )
  if (!small) {
    throw new AppError("avatar.unreadable", "Gambar itu tidak dapat diproses.")
  }
  return small
}

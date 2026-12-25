import decodeQR from "qr/decode.js"

/** The text of a QR code in a picture. Undefined when there is none to read. */
export function readQr(image: Pick<ImageData, "data" | "width" | "height">) {
  try {
    return decodeQR(image)
  } catch {
    return undefined
  }
}

/** Reads what `source` shows now, at most `size` wide and high. In the browser only. */
export function readQrFrom(
  source: ImageBitmap | HTMLVideoElement,
  width: number,
  height: number,
  size: number
) {
  const scale = Math.min(1, size / Math.max(width, height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const context = canvas.getContext("2d", { willReadFrequently: true })
  if (!context || !canvas.width || !canvas.height) {
    return undefined
  }
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  return readQr(context.getImageData(0, 0, canvas.width, canvas.height))
}

export async function readQrFromPicture(picture: Blob) {
  const bitmap = await createImageBitmap(picture).catch(() => undefined)
  if (!bitmap) {
    return undefined
  }
  // A blurred one can be clearer when it is smaller.
  let text: string | undefined
  for (const size of [2000, 1200, 800]) {
    text ||= readQrFrom(bitmap, bitmap.width, bitmap.height, size)
  }
  bitmap.close()
  return text
}

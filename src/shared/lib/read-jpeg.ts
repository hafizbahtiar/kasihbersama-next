/** Below what a server action accepts: `bodySizeLimit` in `next.config.ts`. */
export const MAX_JPEG_BYTES = 2_500_000
/** A small file can hold a huge picture, which stops the browser of whoever opens it. */
const MAX_PIXELS = 25_000_000

/** Without reading it, so it can be asked before a limit is counted. */
export const mayBeJpeg = (
  picture: unknown,
  maxBytes = MAX_JPEG_BYTES
): picture is Blob => picture instanceof Blob && picture.size <= maxBytes

/**
 * A picture sent by a browser. It made a small JPEG already, but anyone can call
 * an action with anything: undefined if it is not one, or far too large to show.
 */
export async function readJpeg(picture: unknown, maxBytes = MAX_JPEG_BYTES) {
  if (!mayBeJpeg(picture, maxBytes)) {
    return undefined
  }
  const content = await picture.arrayBuffer()
  const pixels = pixelsOf(new DataView(content))
  return pixels && pixels <= MAX_PIXELS ? content : undefined
}

/** As its header says. Undefined when it does not begin as a JPEG does. */
function pixelsOf(bytes: DataView) {
  if (bytes.byteLength < 4 || bytes.getUint16(0) !== 0xffd8) {
    return undefined
  }
  // One part after another, each with its own length, up to the picture's size.
  for (let at = 2; at + 9 <= bytes.byteLength;) {
    const marker = bytes.getUint16(at)
    const isSize =
      marker >= 0xffc0 &&
      marker <= 0xffcf &&
      ![0xffc4, 0xffc8, 0xffcc].includes(marker)
    if (isSize) {
      return bytes.getUint16(at + 5) * bytes.getUint16(at + 7)
    }
    const length = bytes.getUint16(at + 2)
    // Not a part, or the picture itself already.
    if (marker < 0xffc0 || marker === 0xffda || length < 2) {
      return undefined
    }
    at += 2 + length
  }
  return undefined
}

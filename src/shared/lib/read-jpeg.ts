/** Far above what `makeJpeg` makes, and below what a server action accepts. */
export const MAX_JPEG_BYTES = 800_000

/**
 * A picture sent by a browser. It made a small JPEG already, but anyone can call
 * an action with anything: undefined if it is not one.
 */
export async function readJpeg(picture: unknown) {
  if (!(picture instanceof Blob) || picture.size > MAX_JPEG_BYTES) {
    return undefined
  }
  const content = await picture.arrayBuffer()
  const [first, second, third] = new Uint8Array(content)
  return first === 0xff && second === 0xd8 && third === 0xff
    ? content
    : undefined
}

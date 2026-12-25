/**
 * One of our private pictures, or 404. The access of someone who left can end at
 * any time, so a browser never shows one again without asking us. With `tag` it
 * may keep its copy, and is told when that is still the right one.
 */
export function pictureResponse(
  request: Request,
  picture: ArrayBuffer | null | undefined,
  tag?: string
) {
  if (!picture) {
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    })
  }
  const headers: Record<string, string> = {
    "Cache-Control": tag ? "private, no-cache" : "private, no-store",
  }
  if (tag) {
    headers.ETag = `"${tag}"`
    if (request.headers.get("If-None-Match")?.includes(headers.ETag)) {
      return new Response(null, { status: 304, headers })
    }
  }
  return new Response(picture, {
    headers: { ...headers, "Content-Type": "image/jpeg" },
  })
}

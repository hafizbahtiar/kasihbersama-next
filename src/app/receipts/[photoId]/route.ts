import { getCurrentUser } from "@/features/auth/services/session"
import { getReceiptPhotos } from "@/features/tasks/services"

export async function GET(
  _: Request,
  { params }: RouteContext<"/receipts/[photoId]">
) {
  const user = await getCurrentUser()
  const { photoId } = await params
  const picture = user && (await getReceiptPhotos().read(user, photoId))
  if (!picture) {
    return new Response(null, { status: 404 })
  }
  return new Response(picture, {
    headers: {
      "Content-Type": "image/jpeg",
      // This browser only. A new picture has a new address.
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  })
}

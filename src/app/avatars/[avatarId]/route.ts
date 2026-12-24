import { getCurrentUser } from "@/features/auth/services/session"
import { getAvatarService } from "@/features/profile/services"

export async function GET(
  _: Request,
  { params }: RouteContext<"/avatars/[avatarId]">
) {
  const user = await getCurrentUser()
  const { avatarId } = await params
  const picture = user && (await getAvatarService().read(user, avatarId))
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

import { getCurrentUser } from "@/features/auth/services/session"
import { getAvatarService } from "@/features/profile/services"
import { pictureResponse } from "@/shared/lib/picture-response"

export async function GET(
  request: Request,
  { params }: RouteContext<"/avatars/[avatarId]">
) {
  const user = await getCurrentUser()
  const { avatarId } = await params
  const picture = user && (await getAvatarService().read(user, avatarId))
  return pictureResponse(request, picture, avatarId)
}

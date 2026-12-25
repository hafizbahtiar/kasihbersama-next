import { getCurrentUser } from "@/features/auth/services/session"
import { getReceiptPhotos } from "@/features/tasks/services"
import { pictureResponse } from "@/shared/lib/picture-response"

export async function GET(
  request: Request,
  { params }: RouteContext<"/receipts/[photoId]">
) {
  const user = await getCurrentUser()
  const { photoId } = await params
  const picture = user && (await getReceiptPhotos().read(user, photoId))
  return pictureResponse(request, picture)
}

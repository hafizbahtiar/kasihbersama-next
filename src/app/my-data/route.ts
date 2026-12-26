import { loginPath } from "@/features/auth/lib/redirect"
import { getCurrentUser } from "@/features/auth/services/session"
import { getOwnDataService } from "@/features/account/services"
import { businessPath } from "@/features/profile/lib/business-pages"
import { AppError } from "@/shared/lib/app-error"

/**
 * Everything of the reader's own, as a file. With `business` and `year`, only
 * what they spent on that business then.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser()
  const { searchParams } = new URL(request.url)
  const businessId = searchParams.get("business")
  if (!user) {
    const next = businessId ? businessPath(businessId) : "/security"
    return Response.redirect(new URL(loginPath(next), request.url))
  }
  // Only from our own page or typed in, so no other site can start it.
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return new Response(null, { status: 403 })
  }
  try {
    const service = getOwnDataService()
    const { name, parts } = await (businessId
      ? service.openYear(user, businessId, searchParams.get("year") ?? "")
      : service.open(user))
    const encoder = new TextEncoder()
    return new Response(
      new ReadableStream<Uint8Array>({
        async pull(controller) {
          const { done, value } = await parts.next()
          if (done) {
            controller.close()
          } else {
            controller.enqueue(encoder.encode(value))
          }
        },
      }),
      {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Disposition": `attachment; filename="${name}"`,
          "Cache-Control": "no-store",
        },
      }
    )
  } catch (cause) {
    if (cause instanceof AppError) {
      return new Response(cause.message, {
        status: cause.code === "rate_limit.exceeded" ? 429 : 404,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      })
    }
    throw cause
  }
}

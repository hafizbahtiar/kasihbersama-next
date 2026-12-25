import { getCurrentUser } from "@/features/auth/services/session"
import { getOwnDataService } from "@/features/account/services"
import { AppError } from "@/shared/lib/app-error"

/** Everything of the reader's own, as a file. */
export async function GET(request: Request) {
  const user = await getCurrentUser()
  if (!user) {
    return Response.redirect(new URL("/login?next=/security", request.url))
  }
  // Only from our own page or typed in, so no other site can start it.
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return new Response(null, { status: 403 })
  }
  try {
    const { name, parts } = await getOwnDataService().open(user)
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
        status: 429,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      })
    }
    throw cause
  }
}

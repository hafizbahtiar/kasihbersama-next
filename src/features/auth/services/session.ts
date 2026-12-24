import "server-only"

import { cache } from "react"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"

import { getAppUrl } from "@/infrastructure/app-url"

import { loginPath, pathAfterLogin, secondStepPath } from "../lib/redirect"
import { SESSION_MS } from "./auth-service"
import { getAuthService, getSecondStepService } from "."

const COOKIE = "kb_session"

export async function readSessionToken() {
  return (await cookies()).get(COOKIE)?.value
}

export async function saveSessionToken(token: string) {
  ;(await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: getAppUrl().startsWith("https:"),
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MS / 1000,
  })
}

export async function clearSessionToken() {
  ;(await cookies()).delete(COOKIE)
}

/** Asks the database once per request, however many components need the user. */
export const getCurrentUser = cache(async () => {
  const token = await readSessionToken()
  return token ? getAuthService().currentUser(token) : undefined
})

/** Set when this browser gave the password and still owes the second step. */
export async function findSecondStep() {
  const token = await readSessionToken()
  return token ? getSecondStepService().find(token) : undefined
}

/** For pages only of use to someone signed out: anyone else goes on from here. */
export async function skipIfSignedIn(
  searchParams: Promise<{ next?: string | string[] }>
) {
  const { next } = await searchParams
  const path = pathAfterLogin(`?next=${encodeURIComponent(String(next ?? ""))}`)
  if (await getCurrentUser()) {
    redirect(path)
  }
  if (await findSecondStep()) {
    redirect(secondStepPath(path))
  }
}

/**
 * Call it in every page and action that needs a signed-in user. A layout is not
 * enough: Next.js does not run it again when moving between its pages.
 */
export async function requireUser(path: string) {
  const user = await getCurrentUser()
  if (user) {
    return user
  }
  redirect((await findSecondStep()) ? secondStepPath(path) : loginPath(path))
}

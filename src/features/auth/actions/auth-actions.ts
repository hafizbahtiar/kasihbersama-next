"use server"

import { toActionResult } from "@/shared/lib/action-result"

import { getAuthService } from "../services"
import { clientIp } from "../services/client-ip"
import {
  clearSessionToken,
  readSessionToken,
  requireUser,
  saveSessionToken,
} from "../services/session"
import type { RegisterInput } from "../types/auth"

export async function loginAction(email: string, password: string) {
  return toActionResult(async () => {
    await saveSessionToken(
      await getAuthService().login(email, password, await clientIp())
    )
  })
}

export async function logoutAction() {
  return toActionResult(async () => {
    const token = await readSessionToken()
    await clearSessionToken()
    if (token) {
      await getAuthService().logout(token)
    }
  })
}

/** On every other browser and phone. This one stays signed in. */
export async function endOtherSessionsAction() {
  const user = await requireUser("/security")
  return toActionResult(async () =>
    getAuthService().endOtherSessions(user, (await readSessionToken()) ?? "")
  )
}

export async function registerAction(input: RegisterInput) {
  return toActionResult(async () =>
    getAuthService().register(input, await clientIp())
  )
}

export async function verifyEmailAction(token: string, password: string) {
  return toActionResult(async () =>
    getAuthService().verifyEmail(token, password, await clientIp())
  )
}

export async function resendVerificationAction(email: string) {
  return toActionResult(async () =>
    getAuthService().resendVerification(email, await clientIp())
  )
}

export async function forgotPasswordAction(email: string) {
  return toActionResult(async () =>
    getAuthService().forgotPassword(email, await clientIp())
  )
}

export async function resetPasswordAction(token: string, password: string) {
  return toActionResult(async () =>
    getAuthService().resetPassword(token, password, await clientIp())
  )
}

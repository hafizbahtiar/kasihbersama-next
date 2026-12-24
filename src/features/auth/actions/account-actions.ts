"use server"

import { toActionResult } from "@/shared/lib/action-result"

import { getAuthService } from "../services"
import { clientIp } from "../services/client-ip"
import {
  readSessionToken,
  requireUser,
  saveSessionToken,
} from "../services/session"
import type { ChangeEmailInput, ChangePasswordInput } from "../types/auth"

export async function changePasswordAction(input: ChangePasswordInput) {
  const user = await requireUser("/security")
  return toActionResult(async () =>
    saveSessionToken(
      await getAuthService().changePassword(
        user,
        (await readSessionToken()) ?? "",
        input,
        await clientIp()
      )
    )
  )
}

/** Answers with the address the link went to. */
export async function changeEmailAction(input: ChangeEmailInput) {
  const user = await requireUser("/security")
  return toActionResult(async () =>
    getAuthService().changeEmail(user, input, await clientIp())
  )
}

/** From the emailed link, perhaps on a device that is not signed in. */
export async function confirmEmailAction(token: string, password: string) {
  return toActionResult(async () =>
    getAuthService().confirmEmail(token, password, await clientIp())
  )
}

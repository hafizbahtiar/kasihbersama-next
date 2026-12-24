"use server"

import { toActionResult } from "@/shared/lib/action-result"

import { getAuthService, getSecondStepService } from "../services"
import { clientIp } from "../services/client-ip"
import { loginAgain } from "../services/second-step-service"
import {
  readSessionToken,
  requireUser,
  saveSessionToken,
} from "../services/session"
import type { AuthUser } from "../types/auth"
import type { ConnectInput } from "../types/second-step"

async function sessionToken() {
  const token = await readSessionToken()
  if (!token) {
    throw loginAgain()
  }
  return token
}

export async function finishSecondStepSetupAction(input: ConnectInput) {
  return toActionResult(async () =>
    saveSessionToken(
      await getSecondStepService().finishSetup(await sessionToken(), input)
    )
  )
}

export async function confirmSecondStepAction(code: string) {
  return toActionResult(async () =>
    saveSessionToken(
      await getSecondStepService().confirm(await sessionToken(), code)
    )
  )
}

/** Only a label, so it asks for no password. */
export async function renameAuthenticatorAction(id: string, name: string) {
  const user = await requireUser("/security")
  return toActionResult(() => getSecondStepService().rename(user, id, name))
}

/**
 * Every change below asks for the password. Otherwise someone at an unlocked
 * browser could connect their own phone, and lock the owner out.
 */
async function change<T>(
  password: string,
  work: (user: AuthUser) => Promise<T>
) {
  const user = await requireUser("/security")
  return toActionResult(async () => {
    await getAuthService().confirmPassword(
      user.email,
      password,
      await clientIp()
    )
    return work(user)
  })
}

export async function turnOnSecondStepAction(
  password: string,
  input: ConnectInput
) {
  return change(password, async (user) =>
    saveSessionToken(
      await getSecondStepService().turnOn(user, await sessionToken(), input)
    )
  )
}

export async function addAuthenticatorAction(
  password: string,
  input: ConnectInput,
  currentCode: string
) {
  return change(password, (user) =>
    getSecondStepService().addAnother(user, input, currentCode)
  )
}

export async function removeAuthenticatorAction(
  password: string,
  id: string,
  code: string
) {
  return change(password, (user) =>
    getSecondStepService().remove(user, id, code)
  )
}

/** Answers with the new codes. They cannot be read again. */
export async function renewBackupCodesAction(password: string, code: string) {
  return change(password, (user) =>
    getSecondStepService().renewBackupCodes(user, code)
  )
}

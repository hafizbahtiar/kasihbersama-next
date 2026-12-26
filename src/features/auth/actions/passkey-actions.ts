"use server"

import { toActionResult } from "@/shared/lib/action-result"
import { AppError } from "@/shared/lib/app-error"

import { confirmPerson, getAuthService, getPasskeyService } from "../services"
import { clientIp } from "../services/client-ip"
import { readSessionToken, requireUser, saveLogin } from "../services/session"
import type { Proof } from "../types/auth"
import { PROOF_NEEDED, type ThisDevice } from "../types/passkey"

/**
 * Asks for proof only when signing in is a while ago. Otherwise someone at an
 * unlocked browser could give themselves a way back in.
 */
export async function startAddingPasskeyAction(proof?: Proof) {
  const user = await requireUser("/security")
  return toActionResult(async () => {
    if (proof) {
      await confirmPerson(user, proof, await clientIp())
    } else if (
      !(await getAuthService().isRecentLogin((await readSessionToken()) ?? ""))
    ) {
      throw new AppError(PROOF_NEEDED, "Sahkan bahawa ini anda dahulu.")
    }
    return getPasskeyService().startAdding(user)
  })
}

export async function finishAddingPasskeyAction(
  from: ThisDevice,
  response: unknown
) {
  const user = await requireUser("/security")
  return toActionResult(() =>
    getPasskeyService().finishAdding(user, from, response)
  )
}

export async function renamePasskeyAction(id: string, name: string) {
  const user = await requireUser("/security")
  return toActionResult(() => getPasskeyService().rename(user, id, name))
}

export async function removePasskeyAction(id: string, proof: Proof) {
  const user = await requireUser("/security")
  return toActionResult(async () => {
    await confirmPerson(user, proof, await clientIp())
    await getPasskeyService().remove(user, id)
  })
}

export async function startPasskeyLoginAction() {
  return toActionResult(async () =>
    getPasskeyService().startLogin(await clientIp())
  )
}

export async function finishPasskeyLoginAction(response: unknown) {
  return toActionResult(async () =>
    saveLogin(await getPasskeyService().finishLogin(response, await clientIp()))
  )
}

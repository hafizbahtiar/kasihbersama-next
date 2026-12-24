"use server"

import { toActionResult } from "@/shared/lib/action-result"

import {
  getAuthService,
  getPasskeyService,
  getSecondStepService,
} from "../services"
import { clientIp } from "../services/client-ip"
import { requireUser, saveSessionToken } from "../services/session"
import type { AuthUser, Proof } from "../types/auth"

/** Or someone at an unlocked browser could give themselves a way back in. */
async function withProof<T>(
  { password, code }: Proof,
  work: (user: AuthUser) => Promise<T>
) {
  const user = await requireUser("/security")
  return toActionResult(async () => {
    await getAuthService().confirmPassword(
      user.email,
      password,
      await clientIp()
    )
    // Last, because a code works once.
    await getSecondStepService().confirmIfOn(user.id, code)
    return work(user)
  })
}

export async function startAddingPasskeyAction(proof: Proof) {
  return withProof(proof, (user) => getPasskeyService().startAdding(user))
}

export async function finishAddingPasskeyAction(
  name: string,
  response: unknown
) {
  const user = await requireUser("/security")
  return toActionResult(() =>
    getPasskeyService().finishAdding(user, name, response)
  )
}

export async function removePasskeyAction(id: string, proof: Proof) {
  return withProof(proof, (user) => getPasskeyService().remove(user, id))
}

export async function startPasskeyLoginAction() {
  return toActionResult(async () =>
    getPasskeyService().startLogin(await clientIp())
  )
}

export async function finishPasskeyLoginAction(response: unknown) {
  return toActionResult(async () => {
    await saveSessionToken(
      await getPasskeyService().finishLogin(response, await clientIp())
    )
  })
}

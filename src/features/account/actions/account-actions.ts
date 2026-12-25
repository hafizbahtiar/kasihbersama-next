"use server"

import { clientIp } from "@/features/auth/services/client-ip"
import {
  clearSessionToken,
  requireUser,
} from "@/features/auth/services/session"
import { toActionResult } from "@/shared/lib/action-result"

import { getAccountService } from "../services"
import type { Proof } from "../types/account"

export async function eraseAccountAction(proof: Proof) {
  // Outside `toActionResult`, which would swallow the redirect.
  const user = await requireUser("/security?tab=account")
  return toActionResult(async () => {
    await getAccountService().erase(user, proof, await clientIp())
    await clearSessionToken()
  })
}

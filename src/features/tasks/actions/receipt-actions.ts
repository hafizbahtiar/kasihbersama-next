"use server"

import { requireUser } from "@/features/auth/services/session"
import { toActionResult } from "@/shared/lib/action-result"

import { getReceiptReader, testReceiptModel } from "../services"

export async function readReceiptAction(picture: Blob) {
  // Outside `toActionResult`, which would swallow the redirect to login.
  const user = await requireUser("/spending")
  return toActionResult(() =>
    getReceiptReader().then((reader) => reader.read(user, picture))
  )
}

/** For super admins: reads with `choice`, whatever is saved. */
export async function testReceiptAction(choice: unknown, picture: Blob) {
  const user = await requireUser("/system/ai")
  return toActionResult(() => testReceiptModel(user, choice, picture))
}

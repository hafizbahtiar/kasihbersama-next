import {
  startAuthentication,
  startRegistration,
  WebAuthnError,
} from "@simplewebauthn/browser"

import { unwrap } from "@/shared/lib/action-result"
import { AppError } from "@/shared/lib/app-error"

import {
  finishAddingPasskeyAction,
  finishPasskeyLoginAction,
  startAddingPasskeyAction,
  startPasskeyLoginAction,
} from "../actions/passkey-actions"
import type { Proof } from "../types/auth"

/** The name it got. Fails with `PROOF_NEEDED` when it takes a password first. */
export async function addPasskey(proof?: Proof) {
  const optionsJSON = await unwrap(startAddingPasskeyAction(proof))
  const response = await ask(() => startRegistration({ optionsJSON }))
  const name =
    response.authenticatorAttachment === "cross-platform"
      ? "Telefon atau kunci keselamatan"
      : deviceName(navigator.userAgent)
  return unwrap(finishAddingPasskeyAction(name, response))
}

const deviceName = (userAgent: string) =>
  ["iPhone", "iPad", "Android", "Windows", "Mac", "Linux"].find((name) =>
    userAgent.includes(name)
  ) ?? "Peranti saya"

export async function loginWithPasskey() {
  const optionsJSON = await unwrap(startPasskeyLoginAction())
  const response = await ask(() => startAuthentication({ optionsJSON }))
  await unwrap(finishPasskeyLoginAction(response))
}

/** The browser's own dialog. Its errors are in English, and rather technical. */
async function ask<T>(open: () => Promise<T>) {
  try {
    return await open()
  } catch (cause) {
    if (
      cause instanceof WebAuthnError &&
      cause.code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED"
    ) {
      throw new AppError(
        "auth.passkey.exists",
        "Peranti ini sudah ada passkey untuk akaun anda."
      )
    }
    throw new AppError(
      "auth.passkey.cancelled",
      "Passkey tidak digunakan: ia dibatalkan, tiada pada peranti ini, atau tidak disokong pelayar ini."
    )
  }
}

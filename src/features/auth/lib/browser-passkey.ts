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
import { describeThisDevice } from "./this-device"

/** The name it got. Fails with `PROOF_NEEDED` when it takes a password first. */
export async function addPasskey(proof?: Proof) {
  const optionsJSON = await unwrap(startAddingPasskeyAction(proof))
  const response = await ask(() => startRegistration({ optionsJSON }))
  return unwrap(finishAddingPasskeyAction(await describeThisDevice(), response))
}

export async function loginWithPasskey() {
  const optionsJSON = await unwrap(startPasskeyLoginAction())
  const response = await ask(() => startAuthentication({ optionsJSON }))
  return unwrap(finishPasskeyLoginAction(response))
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

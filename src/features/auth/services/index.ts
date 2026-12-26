import "server-only"

import { after } from "next/server"

import { getAppUrl } from "@/infrastructure/app-url"
import { getDatabase } from "@/infrastructure/database"
import { RateLimiter } from "@/infrastructure/database/rate-limiter"
import { getMailer } from "@/infrastructure/mail"
import { getSecretBox } from "@/infrastructure/security"
import { BreachedPasswords } from "@/infrastructure/security/breached-passwords"
import { logError } from "@/shared/lib/log-error"

import { D1AuthRepository } from "../repositories/d1-auth-repository"
import { D1PasskeyRepository } from "../repositories/d1-passkey-repository"
import { D1SecondStepRepository } from "../repositories/d1-second-step-repository"
import type { AuthUser, Proof } from "../types/auth"
import { AuthService, SESSION_MS } from "./auth-service"
import { PasskeyService } from "./passkey-service"
import { SecondStepService } from "./second-step-service"

const afterAnswer = (work: () => Promise<void>) =>
  after(() => work().catch((cause) => logError("Auth email:", cause)))

/**
 * The only file in this feature that names concrete classes. One service per request,
 * because Cloudflare hands over the database with each request.
 */
export function getAuthService() {
  const db = getDatabase()
  return new AuthService({
    repository: new D1AuthRepository(db),
    limiter: new RateLimiter(db),
    getMailer,
    confirmSecondStep: (userId, code) =>
      getSecondStepService().confirmIfOn(userId, code),
    breachedPasswords: new BreachedPasswords(),
    appUrl: getAppUrl(),
    defer: afterAnswer,
  })
}

export function getSecondStepService() {
  const db = getDatabase()
  return new SecondStepService({
    repository: new D1SecondStepRepository(db),
    limiter: new RateLimiter(db),
    getSecretBox,
    sessionMs: SESSION_MS,
    getMailer,
    appUrl: getAppUrl(),
    defer: afterAnswer,
  })
}

/**
 * That it is really them, for what cannot be undone: an open phone or a stolen
 * login is not enough. Throws otherwise.
 */
export async function confirmPerson(
  user: AuthUser,
  proof: Partial<Proof> | null | undefined,
  ip: string
) {
  await getAuthService().confirmPassword(user.email, proof?.password, ip)
  // Last, because a code works once.
  await getSecondStepService().confirmIfOn(user.id, proof?.code)
}

export function getPasskeyService() {
  const db = getDatabase()
  return new PasskeyService({
    repository: new D1PasskeyRepository(db),
    limiter: new RateLimiter(db),
    getMailer,
    appUrl: getAppUrl(),
    defer: afterAnswer,
  })
}

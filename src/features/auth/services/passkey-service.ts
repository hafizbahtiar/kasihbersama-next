import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server"

import type { Mailer } from "../../../infrastructure/mail/mailer.ts"
import { AppError } from "../../../shared/lib/app-error.ts"
import { networkOf } from "../lib/network.ts"
import { ownerNotice } from "../lib/owner-notice.ts"
import { hashToken, newToken } from "../lib/token.ts"
import { passkeyName } from "../lib/passkey-name.ts"
import { parseAuthenticatorName } from "../lib/validation.ts"
import type { PasskeyRepository } from "../repositories/passkey-repository.ts"
import type { AuthUser } from "../types/auth.ts"
import { MAX_PASSKEYS } from "../types/passkey.ts"
import { MAX_AUTHENTICATOR_NAME } from "../types/second-step.ts"
import { PENDING_SESSION_MS, SESSION_MS } from "./auth-service.ts"

const MINUTE = 60_000
/** How long the browser's own dialog may stay open. */
const CHALLENGE_MS = 5 * MINUTE

type Dependencies = {
  repository: PasskeyRepository
  limiter: {
    allow(key: string, limit: number, windowMs: number): Promise<boolean>
  }
  /** Throws when no mail account is set up. */
  getMailer: () => Mailer
  /** Passkeys only work on the address they were made on. */
  appUrl: string
  /** Runs work after the answer is sent, and logs its failure. */
  defer: (work: () => Promise<void>) => void
}

/**
 * Signing in with a fingerprint, face or PIN. It takes the place of the
 * password and nothing else: whoever owes a second step still does.
 */
export class PasskeyService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  list(user: AuthUser) {
    return this.deps.repository.list(user.id)
  }

  /** Only a label, so it takes no proof. */
  async rename(user: AuthUser, id: unknown, rawName: unknown) {
    const name = parseAuthenticatorName(rawName)
    if (
      typeof id !== "string" ||
      !(await this.deps.repository.rename(user.id, id, name))
    ) {
      throw gone()
    }
  }

  /** What the browser needs to make one. The caller asks for proof first. */
  async startAdding(user: AuthUser) {
    const existing = await this.deps.repository.list(user.id)
    if (existing.length >= MAX_PASSKEYS) {
      throw cannotAdd()
    }
    const options = await generateRegistrationOptions({
      rpName: "Kasih Bersama",
      rpID: this.site.hostname,
      userName: user.email,
      userDisplayName: user.displayName,
      userID: new Uint8Array(Buffer.from(user.id)),
      // The same device twice would only confuse the list.
      excludeCredentials: existing.map(({ id }) => ({ id })),
      authenticatorSelection: {
        // Found without typing an email, and never by a mere touch.
        residentKey: "required",
        userVerification: "required",
      },
    })
    await this.saveChallenge(options.challenge, user.id)
    return options
  }

  /**
   * The challenge is the proof: only `startAdding` gives one to this person.
   * Answers with the name it got, with a number when there is one like it.
   */
  async finishAdding(user: AuthUser, rawFrom: unknown, rawResponse: unknown) {
    const from = (rawFrom ?? {}) as Record<string, unknown>
    const device = parseAuthenticatorName(from.device)
    const browser = parseAuthenticatorName(from.browser)
    const response = rawResponse as RegistrationResponseJSON
    const { repository } = this.deps
    const { registrationInfo } = await verifyRegistrationResponse({
      response,
      expectedChallenge: (challenge) =>
        repository.spendChallenge(hashToken(challenge), user.id),
      expectedOrigin: this.site.origin,
      expectedRPID: this.site.hostname,
      requireUserVerification: true,
    }).catch(() => ({ registrationInfo: undefined }))
    if (!registrationInfo) {
      throw new AppError(
        "auth.passkey.invalid",
        "Passkey tidak dapat disimpan. Cuba lagi dari mula."
      )
    }
    const {
      id,
      publicKey,
      counter,
      transports = [],
    } = registrationInfo.credential
    const wanted = passkeyName({
      aaguid: registrationInfo.aaguid,
      transports,
      isElsewhere: response.authenticatorAttachment === "cross-platform",
      device,
      browser,
    }).slice(0, MAX_AUTHENTICATOR_NAME)
    const taken = (await repository.list(user.id)).map(({ name }) => name)
    let name = wanted
    for (let count = 2; taken.includes(name); count++) {
      name = `${wanted.slice(0, MAX_AUTHENTICATOR_NAME - 3)} ${count}`
    }
    if (
      !(await repository.create({
        id,
        userId: user.id,
        name,
        publicKey: Buffer.from(publicKey).toString("base64url"),
        signCount: counter,
        transports,
      }))
    ) {
      throw cannotAdd()
    }
    this.tellOwner(user, `Passkey "${name}" ditambah`)
    return name
  }

  /** The caller asks for proof first. */
  async remove(user: AuthUser, id: unknown) {
    const { repository } = this.deps
    const passkey = (await repository.list(user.id)).find(
      (passkey) => passkey.id === id
    )
    if (!passkey || !(await repository.delete(user.id, passkey.id))) {
      throw gone()
    }
    this.tellOwner(user, `Passkey "${passkey.name}" dibuang`)
  }

  /** Asks for no email, so it cannot reveal who has an account. */
  async startLogin(ip: string) {
    await this.limitTries("start", ip)
    const options = await generateAuthenticationOptions({
      rpID: this.site.hostname,
      userVerification: "required",
    })
    await this.saveChallenge(options.challenge, null)
    return options
  }

  /** The new session's token, as `AuthService.login` answers with. */
  async finishLogin(rawResponse: unknown, ip: string) {
    await this.limitTries("finish", ip)
    const { repository } = this.deps
    const response = rawResponse as AuthenticationResponseJSON | undefined
    const passkey =
      typeof response?.id === "string"
        ? await repository.find(response.id)
        : undefined
    if (!passkey || !response) {
      throw refused()
    }
    const result = await verifyAuthenticationResponse({
      response,
      expectedChallenge: (challenge) =>
        repository.spendChallenge(hashToken(challenge), null),
      expectedOrigin: this.site.origin,
      expectedRPID: this.site.hostname,
      requireUserVerification: true,
      credential: {
        id: passkey.id,
        publicKey: new Uint8Array(Buffer.from(passkey.publicKey, "base64url")),
        counter: passkey.signCount,
      },
    }).catch(() => undefined)
    if (!result?.verified || !passkey.isEmailVerified) {
      throw refused()
    }
    if (passkey.isSuspended) {
      throw new AppError("auth.account.suspended", "Akaun ini digantung.")
    }

    const token = newToken()
    const isCreated = await repository.createSession(passkey, {
      tokenHash: hashToken(token),
      userId: passkey.userId,
      newSignCount: result.authenticationInfo.newCounter,
      expiresAt: new Date(
        Date.now() + (passkey.needsSecondStep ? PENDING_SESSION_MS : SESSION_MS)
      ),
    })
    if (!isCreated) {
      throw refused()
    }
    return token
  }

  private get site() {
    return new URL(this.deps.appUrl)
  }

  private saveChallenge(challenge: string, userId: string | null) {
    return this.deps.repository.saveChallenge({
      challengeHash: hashToken(challenge),
      userId,
      expiresAt: new Date(Date.now() + CHALLENGE_MS),
    })
  }

  private async limitTries(step: "start" | "finish", ip: string) {
    if (
      !(await this.deps.limiter.allow(
        `passkey_${step}:ip:${networkOf(ip)}`,
        60,
        15 * MINUTE
      ))
    ) {
      throw new AppError(
        "rate_limit.exceeded",
        "Terlalu banyak percubaan. Cuba lagi kemudian."
      )
    }
  }

  /** So the owner notices when it was not them. A failed email undoes nothing. */
  private tellOwner({ email }: AuthUser, change: string) {
    this.deps.defer(async () =>
      this.deps
        .getMailer()
        .send({ to: email, ...ownerNotice(change, this.deps.appUrl) })
    )
  }
}

const gone = () =>
  new AppError(
    "auth.passkey.gone",
    "Passkey ini sudah dibuang. Muat semula halaman ini."
  )

const refused = () =>
  new AppError(
    "auth.passkey.invalid",
    "Passkey ini tidak dapat digunakan. Cuba lagi, atau log masuk dengan kata laluan."
  )

const cannotAdd = () =>
  new AppError(
    "auth.passkey.limit",
    `Tidak dapat ditambah. Passkey ini mungkin sudah ada, atau akaun anda sudah ada ${MAX_PASSKEYS}.`
  )

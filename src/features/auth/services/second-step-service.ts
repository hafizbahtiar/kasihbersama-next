import { randomBytes } from "node:crypto"

import type { Mailer } from "../../../infrastructure/mail/mailer.ts"
import type { SecretBox } from "../../../infrastructure/security/secret-box.ts"
import { AppError } from "../../../shared/lib/app-error.ts"
import { logError } from "../../../shared/lib/log-error.ts"
import { ownerNotice } from "../lib/owner-notice.ts"
import { hashToken, newToken } from "../lib/token.ts"
import { matchStep, toBase32 } from "../lib/totp.ts"
import { parseAuthenticatorName } from "../lib/validation.ts"
import type { SecondStepRepository } from "../repositories/second-step-repository.ts"
import type { AuthUser } from "../types/auth.ts"
import {
  MAX_AUTHENTICATORS,
  type ConnectInput,
  type SecondStepSetup,
  type SecondStepStatus,
} from "../types/second-step.ts"

const MINUTE = 60_000
const ISSUER = "Kasih Bersama"
const BACKUP_CODES = 10

type Dependencies = {
  repository: SecondStepRepository
  limiter: {
    allow(key: string, limit: number, windowMs: number): Promise<boolean>
    clear(prefix: string): Promise<void>
  }
  /** Throws when no key is set up. */
  getSecretBox: () => SecretBox
  /** How long a session lasts once the second step is passed. */
  sessionMs: number
  /** Throws when no mail account is set up. */
  getMailer: () => Mailer
  appUrl: string
  /** Runs work after the answer is sent, and logs its failure. */
  defer: (work: () => Promise<void>) => void
}

type Person = Pick<AuthUser, "id" | "email">

/**
 * After the password: a code from one of the person's phones. Super admins must
 * use it, everyone else may turn it on.
 */
export class SecondStepService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  /** Undefined unless this session gave the password and owes a code. */
  async find(sessionToken: string) {
    const pending = await this.deps.repository.findPending(
      hashToken(sessionToken)
    )
    return (
      pending && {
        isSetUp:
          (await this.deps.repository.listAuthenticators(pending.userId))
            .length > 0,
      }
    )
  }

  /** Saves nothing: a setup only counts once a code from it comes back. */
  async startSetup(sessionToken: string): Promise<SecondStepSetup> {
    const person = await this.pending(sessionToken)
    if ((await this.deps.repository.listAuthenticators(person.id)).length) {
      throw alreadySetUp()
    }
    return this.createSetup(person, true)
  }

  /** Answers with the token of the finished session, as `confirm` does. */
  async finishSetup(sessionToken: string, input: ConnectInput) {
    await this.connectFirst(await this.pending(sessionToken), input)
    return this.pass(sessionToken)
  }

  /** Takes a code from any of the apps, or one of the backup codes. */
  async confirm(sessionToken: string, rawCode: unknown) {
    await this.spendCode((await this.pending(sessionToken)).id, rawCode)
    return this.pass(sessionToken)
  }

  // From here on, for someone signed in. The caller confirms the password
  // before each change.

  async status(user: AuthUser): Promise<SecondStepStatus> {
    const { repository } = this.deps
    const [stored, backupCodesLeft] = await Promise.all([
      repository.listAuthenticators(user.id),
      repository.countBackupCodes(user.id),
    ])
    // Named one by one, so the secret never reaches the browser.
    const apps = stored.map(({ id, name, createdAt }) => ({
      id,
      name,
      createdAt,
    }))
    return { apps, backupCodesLeft }
  }

  /** For other changes to the account. Asks nothing when it is off. */
  async confirmIfOn(userId: string, rawCode: unknown) {
    if ((await this.deps.repository.listAuthenticators(userId)).length) {
      await this.spendCode(userId, rawCode)
    }
  }

  /** As `startSetup`, for the first app or another one. */
  startAdding(user: AuthUser, isFirst: boolean) {
    return this.createSetup(user, isFirst)
  }

  /** Answers with a new token for this session. */
  async turnOn(user: AuthUser, sessionToken: string, input: ConnectInput) {
    await this.connectFirst(user, input)
    return this.pass(sessionToken)
  }

  /** Also asks for a code from an app connected before, or a backup code. */
  async addAnother(user: AuthUser, input: ConnectInput, currentCode: unknown) {
    const { repository } = this.deps
    const name = parseAuthenticatorName(input.name)
    const { sealedSecret, lastStep } = this.checkSetup(user.id, input)
    const apps = await repository.listAuthenticators(user.id)
    if (apps.some((app) => app.name.toLowerCase() === name.toLowerCase())) {
      throw nameTaken()
    }
    // Before spending a code on something that cannot work.
    if (!apps.length || apps.length >= MAX_AUTHENTICATORS) {
      throw cannotAdd()
    }
    await this.spendCode(user.id, currentCode)
    if (
      !(await repository.createAnotherAuthenticator({
        userId: user.id,
        name,
        sealedSecret,
        lastStep,
      }))
    ) {
      throw cannotAdd()
    }
    this.tellOwner(user, `Aplikasi pengesah "${name}" disambungkan`)
  }

  async rename(user: AuthUser, id: unknown, rawName: unknown) {
    const { repository } = this.deps
    const name = parseAuthenticatorName(rawName)
    const apps = await repository.listAuthenticators(user.id)
    const app = apps.find((app) => app.id === id)
    if (!app) {
      throw gone()
    }
    if (!(await repository.renameAuthenticator(user.id, app.id, name))) {
      throw nameTaken()
    }
  }

  /** Removing the last one turns the second step off. */
  async remove(user: AuthUser, id: unknown, rawCode: unknown) {
    const { repository } = this.deps
    const apps = await repository.listAuthenticators(user.id)
    const app = apps.find((app) => app.id === id)
    if (!app) {
      throw gone()
    }
    if (user.isSuperAdmin && apps.length === 1) {
      throw mustKeepOne()
    }
    await this.spendCode(user.id, rawCode)
    if (!(await repository.deleteAuthenticator(user.id, app.id))) {
      throw mustKeepOne()
    }
    const { length } = await repository.listAuthenticators(user.id)
    this.tellOwner(
      user,
      length
        ? `Aplikasi pengesah "${app.name}" dibuang`
        : "Pengesahan dua langkah dimatikan"
    )
  }

  /** The only time the new ones can be read. */
  async renewBackupCodes(user: AuthUser, rawCode: unknown) {
    await this.spendCode(user.id, rawCode)
    const codes = newBackupCodes()
    if (
      !(await this.deps.repository.replaceBackupCodes(
        user.id,
        codes.map(hashBackupCode)
      ))
    ) {
      throw wrongCode()
    }
    this.tellOwner(user, "Kod sandaran baharu dibuat")
    return codes
  }

  private createSetup(
    { id, email }: Person,
    withBackupCodes: boolean
  ): SecondStepSetup {
    const bytes = randomBytes(20)
    const secret = toBase32(bytes)
    const backupCodes = withBackupCodes ? newBackupCodes() : []
    const label = encodeURIComponent(`${ISSUER}:${email}`)
    const issuer = encodeURIComponent(ISSUER)
    return {
      secret,
      uri: `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}`,
      backupCodes,
      sealed: this.deps
        .getSecretBox()
        .seal(
          JSON.stringify({ secret: bytes.toString("base64"), backupCodes }),
          setupContext(id)
        ),
    }
  }

  private async connectFirst(person: Person, input: ConnectInput) {
    const name = parseAuthenticatorName(input.name)
    const { backupCodes, ...checked } = this.checkSetup(person.id, input)
    if (
      !(await this.deps.repository.createFirstAuthenticator(
        { userId: person.id, name, ...checked },
        backupCodes.map(hashBackupCode)
      ))
    ) {
      throw alreadySetUp()
    }
    this.tellOwner(person, "Pengesahan dua langkah dihidupkan")
  }

  /** Throws unless the code comes from the app this setup was scanned with. */
  private checkSetup(userId: string, { sealed, code: rawCode }: ConnectInput) {
    const box = this.deps.getSecretBox()
    let setup: { secret: string; backupCodes: string[] }
    try {
      setup = JSON.parse(box.open(String(sealed), setupContext(userId)))
    } catch {
      throw wrongCode()
    }
    const code = tidyCode(rawCode)
    const lastStep = isAppCode(code)
      ? matchStep(Buffer.from(setup.secret, "base64"), code, Date.now())
      : undefined
    if (lastStep === undefined) {
      throw new AppError(
        "auth.second_step.invalid",
        "Kod daripada aplikasi baharu salah. Jika halaman ini pernah dimuat semula, imbas kod QR yang dipaparkan sekarang."
      )
    }
    return {
      sealedSecret: box.seal(setup.secret, secretContext(userId)),
      lastStep,
      backupCodes: setup.backupCodes,
    }
  }

  /** Throws unless it is a code from one of the apps, or a backup code. */
  private async spendCode(userId: string, rawCode: unknown) {
    const code = tidyCode(rawCode)
    const isRight = isAppCode(code)
      ? await this.spendAppCode(userId, code)
      : // Not limited: 80 random bits cannot be guessed, and this way someone
        // who knows the password cannot block the owner from every way in.
        await this.deps.repository.spendBackupCode(userId, hashToken(code))
    if (!isRight) {
      throw wrongCode()
    }
  }

  private async spendAppCode(userId: string, code: string) {
    const { limiter, repository, getSecretBox } = this.deps
    // Per person and not per app, or more apps would mean more guesses.
    const tries = `second_step:${userId}:`
    // The daily limit stops someone who knows the password from guessing
    // slowly for weeks: there are only a million codes.
    if (
      !(await limiter.allow(`${tries}short`, 5, 15 * MINUTE)) ||
      !(await limiter.allow(`${tries}day`, 30, 24 * 60 * MINUTE))
    ) {
      throw new AppError(
        "auth.second_step.locked",
        "Terlalu banyak kod salah. Guna kod sandaran, atau cuba lagi kemudian."
      )
    }
    const box = getSecretBox()
    const apps = await repository.listAuthenticators(userId)
    let unreadable = 0
    for (const app of apps) {
      let secret
      try {
        secret = box.open(app.sealedSecret, secretContext(userId))
      } catch {
        // One of them must not keep the owner from the others.
        unreadable++
        logError("Second step:", new Error(`App ${app.id} cannot be opened.`))
        continue
      }
      const step = matchStep(Buffer.from(secret, "base64"), code, Date.now())
      if (step !== undefined && (await repository.spendStep(app.id, step))) {
        await limiter.clear(tries)
        return true
      }
    }
    if (unreadable && unreadable === apps.length) {
      throw new AppError(
        "auth.second_step.unreadable",
        "Aplikasi pengesah anda tidak dapat disemak sekarang. Guna kod sandaran."
      )
    }
    return false
  }

  private async pending(sessionToken: string): Promise<Person> {
    const pending = await this.deps.repository.findPending(
      hashToken(sessionToken)
    )
    if (!pending) {
      throw loginAgain()
    }
    return { id: pending.userId, email: pending.email }
  }

  /** A new token, so one seen before the second step is worth nothing after. */
  private async pass(sessionToken: string) {
    const token = newToken()
    const isPassed = await this.deps.repository.passSession(
      hashToken(sessionToken),
      {
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + this.deps.sessionMs),
      }
    )
    if (!isPassed) {
      throw loginAgain()
    }
    return token
  }

  /** So the owner notices when it was not them. A failed email undoes nothing. */
  private tellOwner({ email }: Person, change: string) {
    this.deps.defer(async () =>
      this.deps
        .getMailer()
        .send({ to: email, ...ownerNotice(change, this.deps.appUrl) })
    )
  }
}

const setupContext = (userId: string) => `authenticator-setup:${userId}`
const secretContext = (userId: string) => `authenticator:${userId}`

const newBackupCodes = () =>
  Array.from({ length: BACKUP_CODES }, () =>
    toBase32(randomBytes(10)).replace(/.{4}(?=.)/g, "$&-")
  )

const tidyCode = (value: unknown) =>
  (typeof value === "string" ? value : "")
    .slice(0, 100)
    .replace(/[\s-]/g, "")
    .toUpperCase()

const hashBackupCode = (code: string) => hashToken(tidyCode(code))

const isAppCode = (code: string) => /^\d{6}$/.test(code)

const wrongCode = () =>
  new AppError(
    "auth.second_step.invalid",
    "Kod salah atau sudah digunakan. Tunggu kod seterusnya, kemudian cuba lagi."
  )

const alreadySetUp = () =>
  new AppError(
    "auth.second_step.exists",
    "Aplikasi pengesah sudah disambungkan. Muat semula halaman ini."
  )

const nameTaken = () =>
  new AppError(
    "auth.second_step.name",
    "Anda sudah ada peranti dengan nama itu. Pilih nama lain."
  )

const gone = () =>
  new AppError(
    "auth.second_step.gone",
    "Peranti ini sudah dibuang. Muat semula halaman ini."
  )

const cannotAdd = () =>
  new AppError(
    "auth.second_step.limit",
    `Tidak dapat ditambah. Setiap akaun boleh ada hingga ${MAX_AUTHENTICATORS} peranti. Muat semula halaman ini.`
  )

const mustKeepOne = () =>
  new AppError(
    "auth.second_step.required",
    "Akaun super admin mesti ada sekurang-kurangnya satu aplikasi pengesah. Sambungkan yang baharu dahulu."
  )

export const loginAgain = () =>
  new AppError(
    "auth.session.expired",
    "Masa untuk langkah ini sudah tamat. Log masuk semula."
  )

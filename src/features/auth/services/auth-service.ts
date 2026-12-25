import type { Mailer } from "../../../infrastructure/mail/mailer.ts"
import { AppError } from "../../../shared/lib/app-error.ts"
import { logError } from "../../../shared/lib/log-error.ts"
import { networkOf } from "../lib/network.ts"
import { ownerNotice } from "../lib/owner-notice.ts"
import {
  hashPassword,
  isOutdated,
  verifyNothing,
  verifyPassword,
} from "../lib/password.ts"
import { hashToken, newToken } from "../lib/token.ts"
import {
  parseDisplayName,
  parseEmail,
  parseNewPassword,
  parsePassword,
  parseToken,
} from "../lib/validation.ts"
import type {
  Account,
  AuthRepository,
} from "../repositories/auth-repository.ts"
import type {
  AuthUser,
  ChangeEmailInput,
  ChangePasswordInput,
  EmailTokenPurpose,
  RegisterInput,
} from "../types/auth.ts"

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

export const SESSION_MS = 30 * DAY
/** How long there is to pass the second step. */
export const PENDING_SESSION_MS = 15 * MINUTE
/** How long signing in counts as proof that it is still the same person. */
const PROOF_MS = 10 * MINUTE
const PASSWORD_WINDOW = 15 * MINUTE
const TRIES_PER_NETWORK = 5
/** Across all networks. High, or a few strangers could lock the owner out. */
const TRIES_PER_ACCOUNT = 50

const EMAILS = {
  verify_email: {
    path: "/verify-email",
    lifetimeMs: DAY,
    subject: "Sahkan e-mel anda",
    body: "Tekan butang di bawah untuk mengesahkan akaun Kasih Bersama anda. Pautan ini sah selama 24 jam.",
    note: "Jika anda tidak mendaftar, abaikan e-mel ini.",
    label: "Sahkan e-mel",
  },
  reset_password: {
    path: "/reset-password",
    lifetimeMs: HOUR,
    subject: "Pilih kata laluan baharu",
    body: "Tekan butang di bawah untuk memilih kata laluan baharu. Pautan ini sah selama 1 jam.",
    note: "Jika anda tidak memintanya, abaikan e-mel ini. Kata laluan anda tidak berubah.",
    label: "Pilih kata laluan",
  },
  change_email: {
    path: "/confirm-email",
    lifetimeMs: HOUR,
    subject: "Sahkan e-mel baharu anda",
    body: "Tekan butang di bawah untuk menggunakan alamat ini pada akaun Kasih Bersama anda. Pautan ini sah selama 1 jam.",
    note: "Jika anda tidak memintanya, abaikan e-mel ini. Tiada apa-apa berubah.",
    label: "Sahkan e-mel baharu",
  },
} satisfies Record<EmailTokenPurpose, object>

/** For someone registering an email that has an account already. */
const ALREADY_REGISTERED = {
  subject: "Anda sudah mempunyai akaun",
  heading: "Anda sudah mempunyai akaun",
  body: 'Seseorang, mungkin anda, cuba mendaftar dengan e-mel ini. Akaun anda tidak berubah. Log masuk seperti biasa, atau tekan "Lupa kata laluan" di halaman itu untuk memilih kata laluan baharu.',
  note: "Jika bukan anda, abaikan e-mel ini.",
}

/** For someone changing their email to one that has an account already. */
const ALREADY_USED = {
  subject: "E-mel ini sudah mempunyai akaun",
  heading: "E-mel ini sudah mempunyai akaun",
  body: "Seseorang, mungkin anda, cuba menggunakan alamat ini pada akaun Kasih Bersama yang lain. Tiada apa-apa berubah, kerana alamat ini sudah mempunyai akaunnya sendiri.",
  note: "Jika bukan anda, abaikan e-mel ini.",
}

type Dependencies = {
  repository: AuthRepository
  limiter: {
    allow(key: string, limit: number, windowMs: number): Promise<boolean>
    clear(prefix: string): Promise<void>
  }
  /** Throws when no mail account is set up. Signing in never calls it. */
  getMailer: () => Mailer
  /** Throws unless the code is right, or two-step login is off. */
  confirmSecondStep: (userId: string, code: unknown) => Promise<void>
  breachedPasswords: { has(password: string): Promise<boolean> }
  appUrl: string
  /** Runs work after the answer is sent, so its duration reveals nothing. */
  defer: (work: () => Promise<void>) => void
}

/** The rules for accounts and sessions. Knows nothing of cookies or SQL. */
export class AuthService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  /**
   * Creates the account without signing in: the email must be verified first.
   * Answers the same when the email has an account already; only its inbox is
   * told, or gets the link again when it was never confirmed. False when the
   * email could not be sent.
   */
  async register(input: RegisterInput, ip: string) {
    const displayName = parseDisplayName(input.displayName)
    const email = parseEmail(input.email)
    const password = parseNewPassword(input.password, [email, displayName])
    // Before creating anything: without mail, nobody could activate the account.
    this.deps.getMailer()
    await this.limitByIp("register", ip, 10, HOUR)
    await this.refuseBreached(password)
    // Counted for every email, or stopping would reveal which have an account.
    await this.limit(`register:email:${hashToken(email)}`, 5, HOUR)

    const userId = await this.deps.repository.createAccount({
      displayName,
      email,
      passwordHash: await hashPassword(password),
    })
    try {
      const existing = userId
        ? undefined
        : await this.deps.repository.findAccount(email)
      const isWaiting =
        existing && !existing.isEmailVerified && !existing.isSuspended
      const linkFor = isWaiting ? existing.id : userId
      if (linkFor) {
        await this.sendLink(linkFor, email, "verify_email")
      } else {
        await this.deps.getMailer().send({
          to: email,
          ...ALREADY_REGISTERED,
          action: { label: "Log masuk", url: `${this.deps.appUrl}/login` },
        })
      }
      return true
    } catch (cause) {
      logError("Registration email:", cause)
      return false
    }
  }

  /**
   * The new session's token, for the cookie. Where a second step is needed, it
   * is good for nothing else yet: see `SecondStepService`.
   */
  async login(rawEmail: string, rawPassword: string, ip: string) {
    const email = parseEmail(rawEmail)
    const password = parsePassword(rawPassword)
    await this.limitByIp("login", ip, 30, 15 * MINUTE)

    const account = await this.checkPassword(email, password, ip)
    // An unverified account answers, and keeps counting tries, as a wrong
    // password does. Otherwise registering an email and then logging in would
    // reveal whether it had an account before.
    if (!account?.isEmailVerified) {
      throw new AppError(
        "auth.credentials.invalid",
        "E-mel atau kata laluan salah, atau e-mel anda belum disahkan."
      )
    }
    await this.deps.limiter.clear(passwordTries(email))
    if (account.isSuspended) {
      throw new AppError("auth.account.suspended", "Akaun ini digantung.")
    }

    let { passwordHash } = account
    if (isOutdated(passwordHash)) {
      // Only now is the password at hand to hash again.
      const newHash = await hashPassword(password)
      await this.deps.repository.replaceHash(account.id, passwordHash, newHash)
      passwordHash = newHash
    }

    const token = newToken()
    const isCreated = await this.deps.repository.createSession({
      tokenHash: hashToken(token),
      userId: account.id,
      passwordHash,
      expiresAt: new Date(
        Date.now() + (account.needsSecondStep ? PENDING_SESSION_MS : SESSION_MS)
      ),
    })
    if (!isCreated) {
      throw wrongCredentials()
    }
    return token
  }

  /** For changes that someone at an unlocked browser must not make. */
  async confirmPassword(email: string, rawPassword: unknown, ip: string) {
    const account = await this.checkPassword(
      email,
      parsePassword(rawPassword),
      ip
    )
    if (!account) {
      throw new AppError("auth.credentials.invalid", "Kata laluan salah.")
    }
    await this.deps.limiter.clear(passwordTries(email))
    return account
  }

  /**
   * Ends every other session and unused link. Answers with a new token for this
   * one, so a copy of the old cookie is worth nothing either.
   */
  async changePassword(
    user: AuthUser,
    sessionToken: string,
    input: ChangePasswordInput,
    ip: string
  ) {
    const password = parseNewPassword(input.newPassword, [
      user.email,
      user.displayName,
    ])
    const { passwordHash } = await this.confirmPassword(
      user.email,
      input.password,
      ip
    )
    if (await verifyPassword(password, passwordHash)) {
      throw new AppError(
        "auth.password.same",
        "Itu kata laluan anda sekarang. Pilih yang lain."
      )
    }
    await this.refuseBreached(password)
    // Last, because a code works once.
    await this.deps.confirmSecondStep(user.id, input.code)
    const token = newToken()
    if (
      !(await this.deps.repository.changePassword({
        userId: user.id,
        oldHash: passwordHash,
        newHash: await hashPassword(password),
        sessionTokenHash: hashToken(sessionToken),
        newSessionTokenHash: hashToken(token),
      }))
    ) {
      throw new AppError("auth.credentials.invalid", "Kata laluan salah.")
    }
    this.tellOwner(user.email, "Kata laluan anda ditukar")
    return token
  }

  /**
   * Only sends a link: the email changes once the new inbox opens it. Answers
   * the same when that email has an account; only its inbox is told.
   */
  async changeEmail(user: AuthUser, input: ChangeEmailInput, ip: string) {
    const newEmail = parseEmail(input.email)
    if (newEmail === user.email) {
      throw new AppError("auth.email.same", "Itu e-mel anda sekarang.")
    }
    const mailer = this.deps.getMailer()
    await this.confirmPassword(user.email, input.password, ip)
    await this.limit(`change_email:user:${user.id}`, 5, HOUR)
    // Many accounts together must not flood one inbox.
    await this.limit(`change_email:to:${hashToken(newEmail)}`, 5, HOUR)
    await this.deps.confirmSecondStep(user.id, input.code)

    const isTaken = await this.deps.repository.findAccount(newEmail)
    try {
      if (isTaken) {
        await mailer.send({
          to: newEmail,
          ...ALREADY_USED,
          action: { label: "Log masuk", url: `${this.deps.appUrl}/login` },
        })
      } else {
        await this.sendLink(user.id, newEmail, "change_email", newEmail)
      }
    } catch (cause) {
      logError("Change email:", cause)
      throw new AppError(
        "auth.email.not_sent",
        "E-mel gagal dihantar. Cuba lagi selepas beberapa minit."
      )
    }
    this.tellOwner(user.email, "Seseorang meminta e-mel akaun anda ditukar")
    return newEmail
  }

  /**
   * Asks for the password of the account that gets the new email, as
   * `verifyEmail` does. Otherwise someone could put another person's email on
   * their own account, and receive that person's invitations.
   */
  async confirmEmail(rawToken: string, rawPassword: string, ip: string) {
    const password = parsePassword(rawPassword)
    const tokenHash = hashToken(parseToken(rawToken))
    await this.limitByIp("login", ip, 30, 15 * MINUTE)
    const { repository } = this.deps
    const owner = await repository.findEmailTokenOwner(
      tokenHash,
      "change_email"
    )
    if (!owner) {
      throw deadLink()
    }
    const oldEmail = owner.email
    await this.confirmPassword(oldEmail, password, ip)
    if (!(await repository.changeEmail(tokenHash))) {
      throw deadLink()
    }
    this.tellOwner(oldEmail, "E-mel akaun anda ditukar", false)
  }

  currentUser(sessionToken: string) {
    return this.deps.repository.findSessionUser(hashToken(sessionToken))
  }

  /** They signed in so recently that asking again would only annoy. */
  isRecentLogin(sessionToken: string) {
    return this.deps.repository.provedSince(
      hashToken(sessionToken),
      new Date(Date.now() - PROOF_MS)
    )
  }

  logout(sessionToken: string) {
    return this.deps.repository.deleteSession(hashToken(sessionToken))
  }

  /** Logins on other browsers and phones. */
  countOtherSessions(userId: string, sessionToken: string) {
    return this.deps.repository.countOtherSessions(
      userId,
      hashToken(sessionToken)
    )
  }

  /** Asks for no password: it must be quick when something is wrong. */
  async endOtherSessions({ id, email }: AuthUser, sessionToken: string) {
    await this.deps.repository.deleteOtherSessions(id, hashToken(sessionToken))
    this.tellOwner(email, "Semua log masuk anda di tempat lain ditamatkan")
  }

  /** Answers the same whether or not the account exists. */
  async resendVerification(rawEmail: string, ip: string) {
    await this.requestLink(rawEmail, ip, "verify_email")
  }

  /** Answers the same whether or not the account exists. */
  async forgotPassword(rawEmail: string, ip: string) {
    await this.requestLink(rawEmail, ip, "reset_password")
  }

  /**
   * Asks for the password too. Otherwise someone could register another person's
   * email, and own the account once that person presses the link.
   */
  async verifyEmail(rawToken: string, rawPassword: string, ip: string) {
    const password = parsePassword(rawPassword)
    const tokenHash = hashToken(parseToken(rawToken))
    await this.limitByIp("login", ip, 30, 15 * MINUTE)
    const { repository } = this.deps
    const owner = await repository.findEmailTokenOwner(
      tokenHash,
      "verify_email"
    )
    if (!owner) {
      throw deadLink()
    }
    const { email } = owner
    if (!(await this.checkPassword(email, password, ip))) {
      throw new AppError(
        "auth.credentials.invalid",
        "Kata laluan salah. Guna kata laluan yang dipilih semasa mendaftar."
      )
    }
    if (!(await repository.verifyEmail(tokenHash))) {
      throw deadLink()
    }
    await this.deps.limiter.clear(passwordTries(email))
  }

  /**
   * Also ends every session and removes every passkey, in case someone else had
   * the old password.
   */
  async resetPassword(rawToken: string, rawPassword: string, ip: string) {
    const tokenHash = hashToken(parseToken(rawToken))
    await this.limitByIp("use_reset_link", ip, 30, 15 * MINUTE)
    const { repository } = this.deps
    // Checked first because hashing is slow, and again when the link is spent.
    const owner = await repository.findEmailTokenOwner(
      tokenHash,
      "reset_password"
    )
    if (!owner) {
      throw deadLink()
    }
    const { email, displayName } = owner
    const password = parseNewPassword(rawPassword, [email, displayName])
    await this.refuseBreached(password)
    if (
      !(await repository.resetPassword(tokenHash, await hashPassword(password)))
    ) {
      throw deadLink()
    }
    await this.deps.limiter.clear(passwordTries(email))
    this.tellOwner(email, "Kata laluan anda ditukar")
  }

  /** So the owner notices when it was not them. A failed email undoes nothing. */
  private tellOwner(email: string, change: string, canReset = true) {
    this.deps.defer(async () =>
      this.deps.getMailer().send({
        to: email,
        ...ownerNotice(change, this.deps.appUrl, canReset),
      })
    )
  }

  private async refuseBreached(password: string) {
    if (await this.deps.breachedPasswords.has(password)) {
      throw new AppError(
        "auth.password.breached",
        "Kata laluan ini pernah bocor di laman lain, jadi mudah diteka. Pilih yang lain."
      )
    }
  }

  /** The account, or undefined when the email or password is wrong. */
  private async checkPassword(email: string, password: string, ip: string) {
    const { limiter, repository } = this.deps
    // Counted before checking, so tries sent all at once count too. Unknown
    // emails count the same, or being locked would reveal who has an account.
    const tries = passwordTries(email)
    if (
      !(await limiter.allow(
        `${tries}ip:${networkOf(ip)}`,
        TRIES_PER_NETWORK,
        PASSWORD_WINDOW
      )) ||
      !(await limiter.allow(`${tries}all`, TRIES_PER_ACCOUNT, PASSWORD_WINDOW))
    ) {
      throw new AppError(
        "auth.account.locked",
        "Terlalu banyak cubaan gagal. Cuba lagi selepas 15 minit, atau tukar kata laluan anda."
      )
    }
    const account = await repository.findAccount(email)
    if (!account?.passwordHash) {
      await verifyNothing(password)
      return undefined
    }
    return (await verifyPassword(password, account.passwordHash))
      ? (account as Account & { passwordHash: string })
      : undefined
  }

  private async requestLink(
    rawEmail: string,
    ip: string,
    purpose: EmailTokenPurpose
  ) {
    const email = parseEmail(rawEmail)
    // The same failure for every email, so it reveals nothing.
    this.deps.getMailer()
    await this.limitByIp(purpose, ip, 20, HOUR)
    this.deps.defer(async () => {
      const account = await this.deps.repository.findAccount(email)
      if (
        !account ||
        account.isSuspended ||
        (purpose === "verify_email" && account.isEmailVerified) ||
        !(await this.deps.limiter.allow(
          `${purpose}:user:${account.id}`,
          5,
          HOUR
        ))
      ) {
        return
      }
      await this.sendLink(account.id, email, purpose)
    })
  }

  private async sendLink(
    userId: string,
    email: string,
    purpose: EmailTokenPurpose,
    newEmail?: string
  ) {
    const { path, lifetimeMs, subject, body, label, note } = EMAILS[purpose]
    const token = newToken()
    await this.deps.repository.saveEmailToken({
      tokenHash: hashToken(token),
      userId,
      purpose,
      expiresAt: new Date(Date.now() + lifetimeMs),
      newEmail,
    })
    // After "#", so browsers never send the token to a server or its logs.
    await this.deps.getMailer().send({
      to: email,
      subject,
      heading: subject,
      body,
      action: { label, url: `${this.deps.appUrl}${path}#token=${token}` },
      note,
    })
  }

  private limitByIp(
    action: string,
    ip: string,
    limit: number,
    windowMs: number
  ) {
    return this.limit(`${action}:ip:${networkOf(ip)}`, limit, windowMs)
  }

  private async limit(key: string, limit: number, windowMs: number) {
    if (!(await this.deps.limiter.allow(key, limit, windowMs))) {
      throw new AppError(
        "rate_limit.exceeded",
        "Terlalu banyak percubaan. Cuba lagi kemudian."
      )
    }
  }
}

/** Hashed, so the counters hold no list of emails. */
const passwordTries = (email: string) => `password:${hashToken(email)}:`

const wrongCredentials = () =>
  new AppError("auth.credentials.invalid", "E-mel atau kata laluan salah.")

const deadLink = () =>
  new AppError(
    "auth.token.invalid",
    "Pautan ini tidak sah, sudah digunakan, atau sudah tamat. Jika anda baru menggunakannya, cuba log masuk. Jika tidak, minta pautan baharu."
  )

import { CONTACT_EMAIL } from "../../../config/site.ts"
import type { Mailer } from "../../../infrastructure/mail/mailer.ts"
import { AppError } from "../../../shared/lib/app-error.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { asId } from "../../circles/services/access.ts"
import type { AccountRepository } from "../repositories/account-repository.ts"
import {
  limitChanges,
  notListed,
  parseActive,
  requireSuperAdmin,
  type Limiter,
} from "./access.ts"

type Dependencies = {
  repository: AccountRepository
  limiter: Limiter
  getMailer: () => Mailer
  appUrl: string
  /** Runs after the answer is sent. A failed email undoes nothing. */
  defer: (work: () => Promise<void>) => void
}

/** Who may use the platform. It shows nothing of what they keep in it. */
export class AccountService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  async list(user: AuthUser) {
    requireSuperAdmin(user)
    return this.deps.repository.list()
  }

  /** Suspending ends every login of theirs at once. Nothing is deleted. */
  async setSuspended(user: AuthUser, id: unknown, isSuspended: unknown) {
    requireSuperAdmin(user)
    const suspend = parseActive(isSuspended)
    await limitChanges(this.deps.limiter, user)
    const account = await this.deps.repository.find(asId(id))
    if (!account) {
      throw notListed()
    }
    // Nor themselves: it could leave nobody to undo it.
    if (account.isSuperAdmin) {
      throw new AppError(
        "system.account.super_admin",
        "Akaun super admin tidak boleh digantung."
      )
    }
    if (
      !(await this.deps.repository.setSuspended(user.id, account.id, suspend))
    ) {
      throw new AppError(
        "system.account.unchanged",
        suspend ? "Akaun ini sudah digantung." : "Akaun ini tidak digantung."
      )
    }
    // An address nobody confirmed may be a stranger's.
    if (account.isEmailVerified) {
      this.tell(account.email, suspend)
    }
  }

  private tell(to: string, isSuspended: boolean) {
    const { getMailer, appUrl, defer } = this.deps
    const subject = isSuspended
      ? "Akaun anda digantung"
      : "Akaun anda dipulihkan"
    defer(async () =>
      getMailer().send({
        to,
        subject,
        heading: subject,
        body: isSuspended
          ? "Pentadbir Kasih Bersama menggantung akaun anda. Anda dilog keluar di semua peranti dan tidak boleh log masuk buat masa ini. Tiada data anda yang dipadam."
          : "Anda boleh log masuk semula. Data anda masih ada seperti sebelum ini.",
        action: isSuspended
          ? { label: "Baca terma penggunaan", url: `${appUrl}/terms` }
          : { label: "Log masuk", url: `${appUrl}/login` },
        note: `Ada pertanyaan? Hubungi ${CONTACT_EMAIL}.`,
      })
    )
  }
}

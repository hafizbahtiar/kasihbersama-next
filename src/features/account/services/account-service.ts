import { CONTACT_EMAIL } from "../../../config/site.ts"
import type { Mailer } from "../../../infrastructure/mail/mailer.ts"
import { AppError } from "../../../shared/lib/app-error.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import type { AccountRepository } from "../repositories/account-repository.ts"
import type { Proof } from "../types/account.ts"

type Dependencies = {
  repository: AccountRepository
  /** Throws unless the password, and the code when that is on, are right. */
  confirm: (user: AuthUser, proof: Proof, ip: string) => Promise<void>
  receipts: {
    eraseCircle(circleId: string): Promise<void>
    eraseUser(userId: string): Promise<void>
  }
  avatars: { erase(user: AuthUser): Promise<void> }
  getMailer: () => Mailer
  appUrl: string
  /** Runs after the answer is sent. A failed email undoes nothing. */
  defer: (work: () => Promise<void>) => void
}

/** Ends an account for good, with everything that is only theirs. */
export class AccountService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  listOwnedCircles(user: AuthUser) {
    return this.deps.repository.listOwned(user.id)
  }

  async erase(user: AuthUser, rawProof: unknown, ip: string) {
    const { repository, receipts, avatars } = this.deps
    if (user.isSuperAdmin) {
      throw new AppError(
        "account.super_admin",
        "Akaun super admin tidak boleh dipadam."
      )
    }
    await this.refuseSharedCircles(user)
    const { password, code } = (rawProof ?? {}) as Partial<Proof>
    await this.deps.confirm(
      user,
      { password: String(password ?? ""), code: String(code ?? "") },
      ip
    )
    // Closed first, so nobody can join while they are being erased.
    const closed = await repository.closeOwned(user.id)
    // Then pictures: if they fail, the account is still there to try again,
    // while without it nobody would know whose they are.
    for (const circleId of closed) {
      await receipts.eraseCircle(circleId)
    }
    await receipts.eraseUser(user.id)
    await avatars.erase(user)
    if (!(await repository.erase(user.id))) {
      // Someone handed them a circle a moment ago.
      await this.refuseSharedCircles(user)
      throw new AppError(
        "account.changed",
        "Akaun anda baru sahaja berubah. Muat semula halaman dan cuba lagi."
      )
    }
    this.tell(user.email)
  }

  private async refuseSharedCircles(user: AuthUser) {
    const { shared } = await this.listOwnedCircles(user)
    if (shared.length) {
      throw new AppError(
        "account.owns_circles",
        `Serahkan atau padam circle ini dahulu: ${shared.map(({ name }) => name).join(", ")}.`
      )
    }
  }

  private tell(to: string) {
    const { getMailer, appUrl, defer } = this.deps
    const subject = "Akaun anda sudah dipadam"
    defer(async () =>
      getMailer().send({
        to,
        subject,
        heading: subject,
        body: "Akaun Kasih Bersama anda dan semua rekod peribadi di dalamnya sudah dipadam. Ini tidak boleh dibatalkan. Anda boleh mendaftar semula dengan e-mel ini pada bila-bila masa.",
        action: { label: "Buka Kasih Bersama", url: appUrl },
        note: `Bukan anda yang memadamnya? Hubungi ${CONTACT_EMAIL}.`,
      })
    )
  }
}

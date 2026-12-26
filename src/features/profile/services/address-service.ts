import { AppError } from "../../../shared/lib/app-error.ts"
import { asNewId } from "../../../shared/lib/new-id.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { asId } from "../../circles/services/access.ts"
import { cleanText, parseAddress } from "../../system/lib/address.ts"
import { planOf } from "../../plans/lib/plan.ts"
import type { AddressRepository } from "../repositories/address-repository.ts"
import type { AddressInput } from "../types/profile.ts"

/** Everyone sees and changes only their own. Only `user` can be trusted. */
export class AddressService {
  private readonly repository: AddressRepository

  constructor(repository: AddressRepository) {
    this.repository = repository
  }

  async list(user: AuthUser) {
    return this.repository.list(user.id)
  }

  /** `newId`: see `asNewId`. */
  async add(user: AuthUser, raw: unknown, newId?: unknown) {
    const id = asNewId(newId)
    const address = parseSavedAddress(raw)
    const { addresses } = planOf(user)
    if (
      !(await this.repository.add(user.id, address, addresses, id)) &&
      // Sent again, the last one allowed is there already.
      !(await this.list(user)).some((saved) => saved.id === id)
    ) {
      throw new AppError(
        "address.limit",
        `Anda boleh menyimpan hingga ${addresses} alamat. Padam satu dahulu.`
      )
    }
  }

  async edit(user: AuthUser, id: unknown, raw: unknown) {
    const address = parseSavedAddress(raw)
    mustExist(await this.repository.update(user.id, asId(id), address))
  }

  async remove(user: AuthUser, id: unknown) {
    mustExist(await this.repository.remove(user.id, asId(id)))
  }
}

function mustExist(isFound: boolean) {
  if (!isFound) {
    throw new AppError("address.not_found", "Alamat ini tidak dijumpai.")
  }
}

function parseSavedAddress(raw: unknown): AddressInput {
  const fields = (raw ?? {}) as Record<string, unknown>
  const label = cleanText(fields.label)
  if (!label || label.length > 40) {
    throw new AppError(
      "address.label.invalid",
      "Isi nama alamat, contohnya Rumah, tidak lebih 40 aksara."
    )
  }
  return { label, ...parseAddress(raw) }
}

import type { AuthUser } from "../../auth/types/auth.ts"
import { asId } from "../../circles/services/access.ts"
import { isPostcode, parsePlace } from "../lib/address.ts"
import type { PostcodeRepository } from "../repositories/postcode-repository.ts"
import {
  alreadyListed,
  notListed,
  parseActive,
  requireSuperAdmin,
} from "./access.ts"

/** Only `user` can be trusted. */
export class PostcodeService {
  private readonly repository: PostcodeRepository

  constructor(repository: PostcodeRepository) {
    this.repository = repository
  }

  /** For the address form of anyone signed in. */
  async findPlaces(postcode: unknown) {
    const code = asId(postcode)
    return isPostcode(code) ? this.repository.findPlaces(code) : []
  }

  async list(user: AuthUser) {
    requireSuperAdmin(user)
    return this.repository.list()
  }

  async add(user: AuthUser, raw: unknown) {
    requireSuperAdmin(user)
    if (!(await this.repository.add(parsePlace(raw)))) {
      throw alreadyListed()
    }
  }

  async edit(user: AuthUser, id: unknown, raw: unknown) {
    requireSuperAdmin(user)
    const result = await this.repository.update(asId(id), parsePlace(raw))
    if (result !== "saved") {
      throw result === "taken" ? alreadyListed() : notListed()
    }
  }

  async setActive(user: AuthUser, id: unknown, isActive: unknown) {
    requireSuperAdmin(user)
    if (!(await this.repository.setActive(asId(id), parseActive(isActive)))) {
      throw notListed()
    }
  }
}

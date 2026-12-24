import { AppError } from "../../../shared/lib/app-error.ts"
import { inMalaysia, isDay } from "../../../shared/lib/format-date.ts"
import { parseDisplayName } from "../../auth/lib/validation.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import type { CircleRepository } from "../../circles/repositories/circle-repository.ts"
import { asId, requireMember } from "../../circles/services/access.ts"
import { parseAddress } from "../../system/lib/address.ts"
import type { ProfileRepository } from "../repositories/profile-repository.ts"
import type {
  OwnProfile,
  ProfileShare,
  ShareableField,
  SharedProfile,
} from "../types/profile.ts"

type Dependencies = {
  repository: ProfileRepository
  circles: Pick<CircleRepository, "findForUser" | "listForUser">
}

/** Everyone changes only their own. Only `user` can be trusted. */
export class ProfileService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  async get(user: AuthUser): Promise<OwnProfile> {
    return {
      displayName: user.displayName,
      ...(await this.deps.repository.find(user.id)),
    }
  }

  async save(user: AuthUser, raw: unknown) {
    const fields = (raw ?? {}) as Record<string, unknown>
    await this.deps.repository.save(user.id, {
      // An older name may break a newer rule. It stays until they change it.
      displayName:
        fields.displayName === user.displayName
          ? user.displayName
          : parseDisplayName(fields.displayName),
      phone: parsePhone(fields.phone),
      birthDate: parseBirthDate(fields.birthDate),
    })
  }

  async saveAddress(user: AuthUser, raw: unknown) {
    await this.deps.repository.saveAddress(user.id, parseAddress(raw))
  }

  /** Every circle they are in, and what it sees. */
  async listShares(user: AuthUser): Promise<ProfileShare[]> {
    const [circles, shares] = await Promise.all([
      this.deps.circles.listForUser(user.id),
      this.deps.repository.listShares(user.id),
    ])
    return circles.map(({ id, name }) => {
      const share = shares.find(({ circleId }) => circleId === id)
      return {
        circleId: id,
        circleName: name,
        phone: share?.phone ?? false,
        birthDate: share?.birthDate ?? false,
      }
    })
  }

  async share(
    user: AuthUser,
    circleId: unknown,
    field: unknown,
    isShared: unknown
  ) {
    const { circle } = await requireMember(this.deps.circles, user, circleId)
    if (!isShareable(field) || typeof isShared !== "boolean") {
      throw new AppError("profile.share.invalid", "Pilihan ini tidak sah.")
    }
    await this.deps.repository.share(user.id, circle.id, field, isShared)
  }

  /** By member. Empty for outsiders. */
  async listShared(
    user: AuthUser,
    circleId: unknown
  ): Promise<Record<string, SharedProfile>> {
    const circle = await this.deps.circles.findForUser(asId(circleId), user.id)
    const shared = circle
      ? await this.deps.repository.listShared(circle.id)
      : []
    return Object.fromEntries(
      shared.map(({ userId, ...profile }) => [userId, profile])
    )
  }
}

const isShareable = (field: unknown): field is ShareableField =>
  field === "phone" || field === "birthDate"

function parsePhone(value: unknown) {
  const phone = asId(value).replace(/[\s()-]/g, "")
  if (!phone) {
    return null
  }
  if (!/^\+?\d{8,15}$/.test(phone)) {
    throw new AppError(
      "profile.phone.invalid",
      "Isi nombor telefon yang betul, contohnya 012-345 6789."
    )
  }
  return phone
}

function parseBirthDate(value: unknown) {
  if (!value) {
    return null
  }
  if (!isDay(value) || value > inMalaysia(new Date()).day) {
    throw new AppError(
      "profile.birth_date.invalid",
      "Pilih tarikh lahir yang betul."
    )
  }
  return value
}

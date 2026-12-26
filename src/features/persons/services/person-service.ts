import { AppError } from "../../../shared/lib/app-error.ts"
import { asNewId } from "../../../shared/lib/new-id.ts"
import { isPlainName, tidyName } from "../../../shared/lib/plain-name.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { canManagePersons } from "../../circles/lib/permissions.ts"
import type { CircleRepository } from "../../circles/repositories/circle-repository.ts"
import {
  asId,
  changed,
  forbidden,
  mustApply,
  requireMember,
} from "../../circles/services/access.ts"
import type { PersonRepository } from "../repositories/person-repository.ts"

type Dependencies = {
  repository: PersonRepository
  circles: Pick<CircleRepository, "findForUser" | "listMembers">
  limiter: {
    allow(key: string, limit: number, windowMs: number): Promise<boolean>
  }
}

/** The rules for the people being cared for. Only `user` can be trusted. */
export class PersonService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  /** Everyone in the circle sees them. Empty for outsiders. */
  async list(user: AuthUser, circleId: unknown) {
    const { circles, repository } = this.deps
    const circle = await circles.findForUser(asId(circleId), user.id)
    return circle ? repository.list(circle.id) : []
  }

  /** `newId`: see `asNewId`. */
  async add(
    user: AuthUser,
    circleId: unknown,
    rawName: unknown,
    rawLinkedUserId: unknown,
    newId?: unknown
  ) {
    const id = asNewId(newId)
    const actor = await this.asManager(user, circleId)
    const fullName = parsePersonName(rawName)
    const linked = await this.findAccount(actor.circleId, rawLinkedUserId, id)
    await this.limit(`person:add:${user.id}`, 50)
    mustApply(
      await this.deps.repository.add(
        actor,
        {
          fullName,
          linkedUserId: linked?.userId ?? null,
        },
        id
      )
    )
  }

  async update(
    user: AuthUser,
    circleId: unknown,
    personId: unknown,
    rawName: unknown,
    rawLinkedUserId: unknown
  ) {
    const actor = await this.asManager(user, circleId)
    const person = await this.findPerson(actor.circleId, personId)
    const fullName = parsePersonName(rawName)
    const linked = await this.findAccount(
      actor.circleId,
      rawLinkedUserId,
      person.id
    )
    const linkedUserId = linked?.userId ?? null
    const isRenamed = fullName !== person.fullName
    const isRelinked = linkedUserId !== person.linkedUserId
    if (!isRenamed && !isRelinked) {
      return
    }
    const subject = [
      isRenamed ? `${person.fullName} kepada ${fullName}` : fullName,
      isRelinked && (linked ? `akaun ${linked.displayName}` : "tanpa akaun"),
    ]
      .filter(Boolean)
      .join(", ")
    mustApply(
      await this.deps.repository.update(
        actor,
        person.id,
        { fullName, linkedUserId },
        subject
      )
    )
  }

  async remove(user: AuthUser, circleId: unknown, personId: unknown) {
    const actor = await this.asManager(user, circleId)
    const person = await this.findPerson(actor.circleId, personId)
    mustApply(await this.deps.repository.remove(actor, person))
  }

  private async limit(key: string, perDay: number) {
    if (!(await this.deps.limiter.allow(key, perDay, 24 * 60 * 60_000))) {
      throw new AppError(
        "rate_limit.exceeded",
        "Had hari ini sudah dicapai. Cuba lagi esok."
      )
    }
  }

  private async asManager(user: AuthUser, circleId: unknown) {
    await this.limit(`person:change:${user.id}`, 500)
    const { actor } = await requireMember(this.deps.circles, user, circleId)
    if (!canManagePersons(actor.role)) {
      throw forbidden()
    }
    return actor
  }

  private async findPerson(circleId: string, personId: unknown) {
    const persons = await this.deps.repository.list(circleId)
    const person = persons.find(({ id }) => id === personId)
    if (!person) {
      throw changed()
    }
    return person
  }

  /** The member to link, or undefined for none. */
  private async findAccount(
    circleId: string,
    userId: unknown,
    personId?: string
  ) {
    if (userId === null) {
      return undefined
    }
    const { circles, repository } = this.deps
    const [members, persons] = await Promise.all([
      circles.listMembers(circleId),
      repository.list(circleId),
    ])
    const member = members.find((candidate) => candidate.userId === userId)
    if (!member) {
      throw changed()
    }
    if (
      persons.some(
        ({ id, linkedUserId }) => linkedUserId === userId && id !== personId
      )
    ) {
      throw new AppError(
        "person.account.taken",
        "Akaun ini sudah dipautkan kepada orang lain dalam circle ini."
      )
    }
    return member
  }
}

function parsePersonName(value: unknown) {
  const name = tidyName(asId(value))
  if (!name || name.length > 160 || !isPlainName(name)) {
    throw new AppError(
      "person.name.invalid",
      "Isi nama, tidak lebih 160 aksara dan tanpa simbol khas."
    )
  }
  return name
}

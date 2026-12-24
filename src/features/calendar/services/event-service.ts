import { AppError } from "../../../shared/lib/app-error.ts"
import { formatDay, isDay } from "../../../shared/lib/format-date.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { canManagePersons } from "../../circles/lib/permissions.ts"
import type { CircleRepository } from "../../circles/repositories/circle-repository.ts"
import {
  asId,
  changed,
  forbidden,
  mustApply,
  requireHelper,
} from "../../circles/services/access.ts"
import { cleanText } from "../../system/lib/address.ts"
import { formatEventTime, isSpread } from "../lib/event-time.ts"
import type { EventRepository } from "../repositories/event-repository.ts"
import type { FamilyEvent, FamilyEventInput } from "../types/calendar.ts"

const DAY = 24 * 60 * 60_000

type Dependencies = {
  repository: EventRepository
  circles: Pick<CircleRepository, "findForUser">
  limiter: {
    allow(key: string, limit: number, windowMs: number): Promise<boolean>
  }
}

/** The rules for family events. Only `user` can be trusted. */
export class EventService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  /** Everyone in the circle sees them. Empty for outsiders. */
  async list(
    user: AuthUser,
    circleId: unknown,
    from: string,
    to: string
  ): Promise<FamilyEvent[]> {
    const circle = await this.deps.circles.findForUser(asId(circleId), user.id)
    return circle ? this.deps.repository.list(circle.id, from, to) : []
  }

  async add(user: AuthUser, circleId: unknown, rawInput: unknown) {
    const actor = await requireHelper(this.deps.circles, user, circleId)
    const input = parse(rawInput)
    if (!(await this.deps.limiter.allow(`event:add:${user.id}`, 200, DAY))) {
      throw new AppError(
        "rate_limit.exceeded",
        "Had hari ini sudah dicapai. Cuba lagi esok."
      )
    }
    mustApply(await this.deps.repository.add(actor, input, describe(input)))
  }

  async edit(
    user: AuthUser,
    circleId: unknown,
    eventId: unknown,
    rawInput: unknown
  ) {
    const actor = await requireHelper(this.deps.circles, user, circleId)
    const event = await this.find(actor.circleId, eventId)
    const input = parse(rawInput)
    const [before, after] = [describe(event), describe(input)]
    if (before !== after) {
      mustApply(
        await this.deps.repository.update(
          actor,
          event.id,
          input,
          `${before}, kepada ${after}`
        )
      )
    }
  }

  /** Whoever added it, or the owner and admins. */
  async remove(user: AuthUser, circleId: unknown, eventId: unknown) {
    const actor = await requireHelper(this.deps.circles, user, circleId)
    const event = await this.find(actor.circleId, eventId)
    if (event.createdBy !== user.id && !canManagePersons(actor.role)) {
      throw forbidden()
    }
    mustApply(
      await this.deps.repository.remove(actor, event.id, describe(event))
    )
  }

  private async find(circleId: string, eventId: unknown) {
    const event = await this.deps.repository.find(circleId, asId(eventId))
    if (!event) {
      throw changed()
    }
    return event
  }
}

const describe = (event: FamilyEventInput) =>
  [
    event.title,
    // Over several days, the time names them.
    !isSpread(event) && formatDay(event.day),
    formatEventTime(event),
    event.place && `di ${event.place}`,
  ]
    .filter(Boolean)
    .join(", ")

function parse(raw: unknown): FamilyEventInput {
  const fields = (raw ?? {}) as Record<string, unknown>
  const title = cleanText(fields.title)
  if (!title || title.length > 200) {
    throw new AppError(
      "event.title.invalid",
      "Isi nama acara, tidak lebih 200 aksara."
    )
  }
  const { day } = fields
  if (!isDay(day) || day < "2000") {
    throw new AppError("event.day.invalid", "Pilih tarikh yang betul.")
  }
  const last = asId(fields.endsOn) || day
  if (!isDay(last) || last < day) {
    throw new AppError(
      "event.end.invalid",
      "Tarikh tamat tidak boleh sebelum tarikh mula."
    )
  }
  const endsOn = last === day ? null : last
  const startsAt = asId(fields.startsAt) || null
  const endsAt = asId(fields.endsAt) || null
  for (const time of [startsAt, endsAt]) {
    if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      throw new AppError("event.time.invalid", "Isi masa yang betul.")
    }
  }
  if (endsAt && !startsAt) {
    throw new AppError("event.end.invalid", "Isi masa mula juga.")
  }
  if (endsAt && startsAt && !endsOn && endsAt <= startsAt) {
    throw new AppError(
      "event.end.invalid",
      "Masa tamat mesti selepas masa mula. Jika tamat esoknya, pilih tarikh tamat."
    )
  }
  const place = cleanText(fields.place) || null
  if (place && place.length > 200) {
    throw new AppError(
      "event.place.invalid",
      "Isi tempat, tidak lebih 200 aksara."
    )
  }
  return { title, day, startsAt, endsOn, endsAt, place }
}

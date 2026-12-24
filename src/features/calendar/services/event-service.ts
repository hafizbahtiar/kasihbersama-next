import { EVENT_LABELS } from "../../../infrastructure/database/schema/index.ts"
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
import { cleanLines, cleanText } from "../../system/lib/address.ts"
import { formatEventTime, isSpread } from "../lib/event-time.ts"
import type { EventRepository } from "../repositories/event-repository.ts"
import type { PersonalEventRepository } from "../repositories/personal-event-repository.ts"
import type { FamilyEvent, FamilyEventInput } from "../types/calendar.ts"

const DAY = 24 * 60 * 60_000

type Dependencies = {
  repository: EventRepository
  personal: PersonalEventRepository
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

  /** Those only they see. */
  async listOwn(user: AuthUser, from: string, to: string) {
    return this.deps.personal.list(user.id, from, to)
  }

  /**
   * One in each circle, or only for themself without any. Every circle is
   * checked before the first is written.
   *
   * shortcut: a circle at a time, so a role lost in between leaves it in some.
   * Put them in one batch if that ever happens.
   */
  async add(user: AuthUser, circleIds: unknown, rawInput: unknown) {
    const input = parse(rawInput)
    const actors = await Promise.all(
      [...new Set(asList(circleIds))].map((circleId) =>
        requireHelper(this.deps.circles, user, circleId)
      )
    )
    if (!(await this.deps.limiter.allow(`event:add:${user.id}`, 200, DAY))) {
      throw new AppError(
        "rate_limit.exceeded",
        "Had hari ini sudah dicapai. Cuba lagi esok."
      )
    }
    if (!actors.length) {
      await this.deps.personal.add(user.id, input)
    }
    for (const actor of actors) {
      mustApply(await this.deps.repository.add(actor, input, describe(input)))
    }
  }

  /** `ids`: the same event in each circle it is changed in. */
  async edit(user: AuthUser, ids: unknown, rawInput: unknown) {
    const input = parse(rawInput)
    const after = describe(input)
    for (const { actor, event, eventId } of await this.find(user, ids)) {
      if (!actor) {
        mustApply(await this.deps.personal.update(user.id, eventId, input))
        continue
      }
      const before = describe(event)
      const isDescribed = before !== after
      if (
        isDescribed ||
        event.label !== input.label ||
        event.notes !== input.notes
      ) {
        mustApply(
          await this.deps.repository.update(
            actor,
            eventId,
            input,
            // The history is kept, so it says that the notes changed, not what
            // they said.
            isDescribed
              ? `${before}, kepada ${after}`
              : `${before}, label atau nota`
          )
        )
      }
    }
  }

  /** Whoever added it, or the owner and admins. */
  async remove(user: AuthUser, ids: unknown) {
    const found = await this.find(user, ids)
    if (
      found.some(
        ({ actor, event }) =>
          actor && event.createdBy !== user.id && !canManagePersons(actor.role)
      )
    ) {
      throw forbidden()
    }
    for (const { actor, event, eventId } of found) {
      mustApply(
        actor
          ? await this.deps.repository.remove(actor, eventId, describe(event))
          : await this.deps.personal.remove(user.id, eventId)
      )
    }
  }

  /** All of them, or none: with the right to change each. */
  private async find(user: AuthUser, ids: unknown) {
    const refs = asList(ids)
    if (!refs.length) {
      throw changed()
    }
    return Promise.all(
      refs.map(async (raw) => {
        const ref = (raw ?? {}) as Record<string, unknown>
        const eventId = asId(ref.eventId)
        if (ref.circleId === null) {
          // Its repository changes nothing of someone else's.
          return { actor: undefined, event: undefined, eventId }
        }
        const actor = await requireHelper(this.deps.circles, user, ref.circleId)
        const event = await this.deps.repository.find(actor.circleId, eventId)
        if (!event) {
          throw changed()
        }
        return { actor, event, eventId }
      })
    )
  }
}

/** More than anyone's circles would only be an attack. */
function asList(value: unknown): unknown[] {
  if (!Array.isArray(value) || value.length > 50) {
    throw changed()
  }
  return value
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
  const label = asId(fields.label) || null
  const known = EVENT_LABELS.find((item) => item === label) ?? null
  if (label && !known) {
    throw new AppError("event.label.invalid", "Pilih label daripada senarai.")
  }
  const notes = cleanLines(fields.notes) || null
  if (notes && notes.length > 1000) {
    throw new AppError(
      "event.notes.invalid",
      "Isi nota, tidak lebih 1000 aksara."
    )
  }
  return { title, day, startsAt, endsOn, endsAt, place, label: known, notes }
}

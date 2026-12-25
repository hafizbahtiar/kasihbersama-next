import {
  EVENT_LABELS,
  EVENT_REPEATS,
} from "../../../infrastructure/database/schema/index.ts"
import { AppError } from "../../../shared/lib/app-error.ts"
import { addDays } from "../../../shared/lib/days.ts"
import { formatDay, isDay } from "../../../shared/lib/format-date.ts"
import { asNewId } from "../../../shared/lib/new-id.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { canManagePersons } from "../../circles/lib/permissions.ts"
import type {
  CircleRepository,
  MemberRef,
} from "../../circles/repositories/circle-repository.ts"
import {
  asId,
  changed,
  forbidden,
  mustApply,
  requireHelper,
} from "../../circles/services/access.ts"
import { cleanLines, cleanText } from "../../system/lib/address.ts"
import { dateInYear, formatEventTime, isSpread } from "../lib/event-time.ts"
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
   * One in each circle, or only for themself without any. `newId`: see
   * `asNewId`.
   */
  async add(
    user: AuthUser,
    circleIds: unknown,
    rawInput: unknown,
    newId?: unknown
  ) {
    const id = asNewId(newId)
    const input = parse(rawInput)
    const actors = await Promise.all(
      [...new Set(asList(circleIds))].map((circleId) =>
        requireHelper(this.deps.circles, user, circleId)
      )
    )
    await this.limit(`event:add:${user.id}`, 200)
    if (actors.length) {
      mustApply(
        await this.deps.repository.add(actors, input, describe(input), id)
      )
    } else {
      await this.deps.personal.add(user.id, input, id)
    }
  }

  /**
   * `ids`: the same event in each circle it is changed in. `rawSeen` is the
   * event as the form showed it, so that saving does not undo what someone else
   * just changed.
   */
  async edit(
    user: AuthUser,
    ids: unknown,
    rawInput: unknown,
    rawSeen?: unknown
  ) {
    const input = parse(rawInput)
    const after = describe(input)
    const found = await this.find(user, ids)
    const seen = rawSeen === undefined ? undefined : parse(rawSeen)
    const mustBeAsSeen = (event: FamilyEvent) => {
      if (
        seen &&
        (Object.keys(seen) as (keyof FamilyEventInput)[]).some(
          (name) => event[name] !== seen[name]
        )
      ) {
        throw changed()
      }
    }
    if (found.ownId !== undefined) {
      const event = await this.deps.personal.find(user.id, found.ownId)
      if (!event) {
        throw changed()
      }
      mustBeAsSeen(event)
      mustApply(await this.deps.personal.update(user.id, event, input))
      return
    }
    found.events.forEach(({ event }) => mustBeAsSeen(event))
    const changes = found.events.flatMap(({ actor, event }) => {
      const before = describe(event)
      if (before !== after) {
        return [{ actor, event, subject: `${before}, kepada ${after}` }]
      }
      // The history is kept, so it says that the notes changed, not what they
      // said.
      return event.label !== input.label || event.notes !== input.notes
        ? [{ actor, event, subject: `${before}, label atau nota` }]
        : []
    })
    if (changes.length) {
      mustApply(await this.deps.repository.update(changes, input))
    }
  }

  /** Whoever added it, or the owner and admins. */
  async remove(user: AuthUser, ids: unknown) {
    const found = await this.find(user, ids)
    if (found.ownId !== undefined) {
      mustApply(await this.deps.personal.remove(user.id, found.ownId))
      return
    }
    if (
      found.events.some(
        ({ actor, event }) =>
          event.createdBy !== user.id && !canManagePersons(actor.role)
      )
    ) {
      throw forbidden()
    }
    mustApply(
      await this.deps.repository.remove(
        found.events.map(({ actor, event }) => ({
          actor,
          event,
          subject: describe(event),
        }))
      )
    )
  }

  /**
   * One event only they see, or the same event in circles where they may change
   * it. Never both: the calendar does not join those.
   */
  private async find(
    user: AuthUser,
    ids: unknown
  ): Promise<
    | { ownId: string }
    | {
        ownId?: undefined
        events: { actor: MemberRef; event: FamilyEvent }[]
      }
  > {
    // By event, so that one named twice is changed once.
    const refs = new Map(
      asList(ids).map((raw) => {
        const { circleId, eventId } = (raw ?? {}) as Record<string, unknown>
        return [asId(eventId), circleId]
      })
    )
    if (!refs.size) {
      throw changed()
    }
    await this.limit(`event:change:${user.id}`, 500)
    if ([...refs.values()].includes(null)) {
      if (refs.size > 1) {
        throw changed()
      }
      // Its repository changes nothing of someone else's.
      return { ownId: [...refs.keys()][0] }
    }
    const events = await Promise.all(
      [...refs].map(async ([eventId, circleId]) => {
        const actor = await requireHelper(this.deps.circles, user, circleId)
        const event = await this.deps.repository.find(actor.circleId, eventId)
        if (!event) {
          throw changed()
        }
        return { actor, event }
      })
    )
    return { events }
  }

  private async limit(key: string, perDay: number) {
    if (!(await this.deps.limiter.allow(key, perDay, DAY))) {
      throw new AppError(
        "rate_limit.exceeded",
        "Had hari ini sudah dicapai. Cuba lagi esok."
      )
    }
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
    event.repeat && "setiap tahun",
  ]
    .filter(Boolean)
    .join(", ")

function parse(raw: unknown): FamilyEventInput {
  const fields = (raw ?? {}) as Record<string, unknown>
  if (
    Object.values(fields).some((it) => it != null && typeof it !== "string")
  ) {
    throw new AppError("event.invalid", "Butiran acara ini tidak sah.")
  }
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
  const repeat = asId(fields.repeat) || null
  const rule = EVENT_REPEATS.find((item) => item === repeat) ?? null
  if (repeat && !rule) {
    throw new AppError("event.repeat.invalid", "Pilih ulangan yang betul.")
  }
  if (
    rule &&
    last >= addDays(dateInYear(day, Number(day.slice(0, 4)) + 1), -1)
  ) {
    throw new AppError(
      "event.repeat.invalid",
      "Acara yang berulang setiap tahun mesti tamat sebelum tahun berikutnya."
    )
  }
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
  return {
    title,
    day,
    startsAt,
    endsOn,
    endsAt,
    place,
    label: known,
    notes,
    repeat: rule,
  }
}

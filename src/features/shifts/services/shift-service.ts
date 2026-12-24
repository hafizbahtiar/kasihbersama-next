import { AppError } from "../../../shared/lib/app-error.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { canManagePersons } from "../../circles/lib/permissions.ts"
import type { CircleRepository } from "../../circles/repositories/circle-repository.ts"
import {
  asId,
  changed,
  forbidden,
  mustApply,
  pickHelper,
  pickPerson,
  requireHelper,
} from "../../circles/services/access.ts"
import type { PersonRepository } from "../../persons/repositories/person-repository.ts"
import { dayName, formatHours } from "../lib/week.ts"
import type { ShiftRepository } from "../repositories/shift-repository.ts"
import type { Shift } from "../types/shift.ts"

const DAY = 24 * 60 * 60_000

type Dependencies = {
  repository: ShiftRepository
  circles: Pick<CircleRepository, "findForUser" | "listMembers">
  persons: Pick<PersonRepository, "list">
  limiter: {
    allow(key: string, limit: number, windowMs: number): Promise<boolean>
  }
}

/** The rules for care shifts. Only `user` can be trusted. */
export class ShiftService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  /** Everyone in the circle sees them. Empty for outsiders. */
  async list(user: AuthUser, circleId: unknown): Promise<Shift[]> {
    const circle = await this.deps.circles.findForUser(asId(circleId), user.id)
    return circle ? this.deps.repository.list(circle.id) : []
  }

  async add(user: AuthUser, circleId: unknown, rawInput: unknown) {
    const actor = await requireHelper(this.deps.circles, user, circleId)
    const { input, person, assignee } = await this.parse(
      actor.circleId,
      rawInput
    )
    if (!(await this.deps.limiter.allow(`shift:add:${user.id}`, 200, DAY))) {
      throw new AppError(
        "rate_limit.exceeded",
        "Had hari ini sudah dicapai. Cuba lagi esok."
      )
    }
    const subject = [
      input.weekdays.map(dayName).join(", "),
      formatHours(input),
      `untuk ${person.fullName}`,
      assignee && `dijaga oleh ${assignee.displayName}`,
    ]
      .filter(Boolean)
      .join(", ")
    mustApply(await this.deps.repository.add(actor, input, subject))
  }

  /** `seenAssigneeId`: see `TaskService.edit`. */
  async edit(
    user: AuthUser,
    circleId: unknown,
    shiftId: unknown,
    rawInput: unknown,
    seenAssigneeId: unknown
  ) {
    const actor = await requireHelper(this.deps.circles, user, circleId)
    const shift = await this.find(actor.circleId, shiftId)
    if (shift.assigneeId !== seenAssigneeId) {
      throw changed()
    }
    const { input, person, assignee } = await this.parse(
      actor.circleId,
      rawInput
    )
    const { weekdays, ...details } = input
    if (weekdays.length !== 1) {
      throw invalidDay()
    }
    const change = { ...details, weekday: weekdays[0] }
    const changes = [
      change.weekday !== shift.weekday && `ke hari ${dayName(change.weekday)}`,
      formatHours(change) !== formatHours(shift) && formatHours(change),
      change.personId !== shift.personId && `untuk ${person.fullName}`,
      change.assigneeId !== shift.assigneeId &&
        (assignee ? `dijaga oleh ${assignee.displayName}` : "belum ada orang"),
    ].filter(Boolean)
    if (changes.length) {
      mustApply(
        await this.deps.repository.update(
          actor,
          shift,
          change,
          "shift_updated",
          [describe(shift), ...changes].join(", ")
        )
      )
    }
  }

  /** "Saya jaga". Only a shift nobody has: of two people, one gets it. */
  async take(user: AuthUser, circleId: unknown, shiftId: unknown) {
    const actor = await requireHelper(this.deps.circles, user, circleId)
    const shift = await this.find(actor.circleId, shiftId)
    if (shift.assigneeId) {
      throw new AppError("shift.taken", "Giliran ini sudah diambil orang lain.")
    }
    mustApply(
      await this.deps.repository.update(
        actor,
        shift,
        { assigneeId: actor.userId },
        "shift_taken",
        describe(shift)
      )
    )
  }

  /** Whoever added it, or the owner and admins. */
  async remove(user: AuthUser, circleId: unknown, shiftId: unknown) {
    const actor = await requireHelper(this.deps.circles, user, circleId)
    const shift = await this.find(actor.circleId, shiftId)
    if (shift.createdBy !== user.id && !canManagePersons(actor.role)) {
      throw forbidden()
    }
    mustApply(await this.deps.repository.remove(actor, shift, describe(shift)))
  }

  private async find(circleId: string, shiftId: unknown) {
    const shift = (await this.deps.repository.list(circleId)).find(
      ({ id }) => id === shiftId
    )
    if (!shift) {
      throw changed()
    }
    return shift
  }

  private async parse(circleId: string, raw: unknown) {
    const fields = (raw ?? {}) as Record<string, unknown>
    const weekdays = parseWeekdays(fields.weekdays)
    const startsAt = parseTime(fields.startsAt)
    const endsAt = parseTime(fields.endsAt)
    const [persons, members] = await Promise.all([
      this.deps.persons.list(circleId),
      this.deps.circles.listMembers(circleId),
    ])
    const person = pickPerson(persons, fields.personId)
    const assignee = pickHelper(members, fields.assigneeId)
    const input = {
      weekdays,
      startsAt,
      endsAt,
      personId: person.id,
      assigneeId: assignee?.userId ?? null,
    }
    return { input, person, assignee }
  }
}

const describe = (shift: Shift) =>
  `${dayName(shift.weekday)}, ${formatHours(shift)}, untuk ${shift.personName}`

const invalidDay = () =>
  new AppError("shift.day.invalid", "Pilih sekurang-kurangnya satu hari.")

function parseWeekdays(value: unknown) {
  const days = [...new Set(Array.isArray(value) ? value : [])]
  if (
    !days.length ||
    !days.every((day) => Number.isInteger(day) && day >= 1 && day <= 7)
  ) {
    throw invalidDay()
  }
  return (days as number[]).sort()
}

function parseTime(value: unknown) {
  const time = asId(value)
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    throw new AppError("shift.time.invalid", "Isi masa mula dan masa tamat.")
  }
  return time
}

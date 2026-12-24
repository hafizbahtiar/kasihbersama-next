import { LIST_TYPES } from "../../../infrastructure/database/schema/list.ts"
import { AppError } from "../../../shared/lib/app-error.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import type {
  CircleRepository,
  MemberRef,
} from "../../circles/repositories/circle-repository.ts"
import {
  asId,
  forbidden,
  requireHelper,
} from "../../circles/services/access.ts"
import { cleanText } from "../../system/lib/address.ts"
import { MAX_PRICE_SEN, MAX_QUANTITY, UNITS } from "../lib/items.ts"
import { canRemoveList } from "../lib/permissions.ts"
import type { ListRepository } from "../repositories/list-repository.ts"
import type { ItemInput, ListType, NewItem } from "../types/list.ts"

const DAY = 24 * 60 * 60_000
/** For each circle, and for each person's own. */
export const MAX_LISTS = 20
export const MAX_ITEMS = 100

type Dependencies = {
  circles: Pick<CircleRepository, "findForUser">
  ofCircle: (actor: MemberRef) => ListRepository
  ofPerson: (ownerId: string) => ListRepository
  limiter: {
    allow(key: string, limit: number, windowMs: number): Promise<boolean>
  }
}

/**
 * The rules for lists. `circleId` is null for someone's own, which nobody else
 * reaches. Only `user` can be trusted.
 */
export class ListService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  /** Everyone in the circle sees its lists. Empty for outsiders. */
  async list(user: AuthUser, circleId: unknown) {
    if (circleId === null) {
      return this.deps.ofPerson(user.id).list()
    }
    const circle = await this.deps.circles.findForUser(asId(circleId), user.id)
    return circle
      ? this.deps
          .ofCircle({
            circleId: circle.id,
            userId: user.id,
            role: circle.role,
            displayName: user.displayName,
          })
          .list()
      : []
  }

  /** Answers with its id, to open it. */
  async create(user: AuthUser, circleId: unknown, raw: unknown) {
    const { lists } = await this.open(user, circleId)
    const fields = asFields(raw)
    const input = { type: parseType(fields.type), title: parseTitle(fields) }
    await this.limit(`list:add:${user.id}`, 100)
    const id = crypto.randomUUID()
    if (!(await lists.create(id, input, MAX_LISTS))) {
      throw (await lists.list()).length >= MAX_LISTS
        ? new AppError(
            "list.limit",
            `Paling banyak ${MAX_LISTS} senarai di satu tempat. Padam satu dahulu.`
          )
        : changed()
    }
    return id
  }

  async rename(
    user: AuthUser,
    circleId: unknown,
    listId: unknown,
    raw: unknown
  ) {
    const { lists } = await this.open(user, circleId)
    const list = await find(lists, listId)
    const title = parseTitle(asFields(raw))
    if (title !== list.title) {
      mustApply(await lists.rename(list, title))
    }
  }

  /** In a circle: whoever created it, its owner or an admin. */
  async remove(user: AuthUser, circleId: unknown, listId: unknown) {
    const { lists, actor } = await this.open(user, circleId)
    const list = await find(lists, listId)
    if (actor && !canRemoveList(actor.role, actor.userId, list)) {
      throw forbidden()
    }
    mustApply(await lists.remove(list))
  }

  async addItems(
    user: AuthUser,
    circleId: unknown,
    listId: unknown,
    raw: unknown
  ) {
    const { lists } = await this.open(user, circleId)
    const items = parseNewItems(raw)
    await this.limit(`list:item:${user.id}`, 2000)
    if (await lists.addItems(asId(listId), items, MAX_ITEMS)) {
      return
    }
    const list = await find(lists, listId)
    const has = (id: string) => list.items.some((item) => item.id === id)
    // Sent again after a lost answer: they are already there.
    if (!items.every(({ id }) => has(id))) {
      throw list.items.length + items.length > MAX_ITEMS
        ? new AppError(
            "list.items.limit",
            `Paling banyak ${MAX_ITEMS} perkara dalam satu senarai. Buang yang sudah dahulu.`
          )
        : changed()
    }
  }

  async editItem(
    user: AuthUser,
    circleId: unknown,
    itemId: unknown,
    raw: unknown
  ) {
    const { lists } = await this.open(user, circleId)
    mustApply(await lists.editItem(asId(itemId), parseItem(raw)))
  }

  async setItemDone(
    user: AuthUser,
    circleId: unknown,
    itemId: unknown,
    isDone: unknown
  ) {
    const { lists } = await this.open(user, circleId)
    mustApply(await lists.setItemDone(asId(itemId), isDone === true))
  }

  async removeItem(user: AuthUser, circleId: unknown, itemId: unknown) {
    const { lists } = await this.open(user, circleId)
    mustApply(await lists.removeItem(asId(itemId)))
  }

  async removeDoneItems(user: AuthUser, circleId: unknown, listId: unknown) {
    const { lists } = await this.open(user, circleId)
    await lists.removeDoneItems(asId(listId))
  }

  async resetItems(user: AuthUser, circleId: unknown, listId: unknown) {
    const { lists } = await this.open(user, circleId)
    await lists.resetItems(asId(listId))
  }

  /** The lists this person may change there. */
  private async open(user: AuthUser, circleId: unknown) {
    if (circleId === null) {
      return { lists: this.deps.ofPerson(user.id) }
    }
    const actor = await requireHelper(this.deps.circles, user, circleId)
    return { lists: this.deps.ofCircle(actor), actor }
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

async function find(lists: ListRepository, listId: unknown) {
  const list = (await lists.list()).find(({ id }) => id === listId)
  if (!list) {
    throw changed()
  }
  return list
}

const asFields = (raw: unknown) => (raw ?? {}) as Record<string, unknown>

function parseType(value: unknown): ListType {
  const type = LIST_TYPES.find((each) => each === value)
  if (!type) {
    throw new AppError("list.type.invalid", "Pilih jenis senarai.")
  }
  return type
}

function parseTitle(fields: Record<string, unknown>) {
  const title = cleanText(fields.title)
  if (!title || title.length > 100) {
    throw new AppError(
      "list.title.invalid",
      "Isi nama senarai, tidak lebih 100 aksara."
    )
  }
  return title
}

function parseItem(raw: unknown): ItemInput {
  const fields = asFields(raw)
  const name = cleanText(fields.name)
  if (!name || name.length > 200) {
    throw new AppError(
      "list.item.invalid",
      "Isi nama perkara, tidak lebih 200 aksara."
    )
  }
  return {
    name,
    quantity: parseQuantity(fields.quantity ?? 1),
    unit: parseUnit(fields.unit ?? null),
    priceSen: parsePriceSen(fields.priceSen ?? null),
  }
}

function parseQuantity(value: unknown) {
  const quantity =
    typeof value === "number" ? Math.round(value * 1000) / 1000 : 0
  if (!(quantity > 0 && quantity <= MAX_QUANTITY)) {
    throw new AppError(
      "list.quantity.invalid",
      `Isi jumlah lebih daripada 0, paling banyak ${MAX_QUANTITY}.`
    )
  }
  return quantity
}

function parseUnit(value: unknown) {
  const unit = UNITS.find((each) => each === value) ?? null
  if (unit !== value) {
    throw new AppError("list.unit.invalid", "Pilih unit daripada senarai.")
  }
  return unit
}

function parsePriceSen(value: unknown) {
  if (value === null) {
    return null
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 0 ||
    value > MAX_PRICE_SEN
  ) {
    throw new AppError("list.price.invalid", "Isi harga seperti 12.50.")
  }
  return value
}

const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/

function parseNewItems(raw: unknown): NewItem[] {
  if (!Array.isArray(raw) || !raw.length || raw.length > MAX_ITEMS) {
    throw new AppError("list.item.invalid", "Isi nama perkara.")
  }
  const items = raw.map((each) => ({
    id: asId(asFields(each).id),
    ...parseItem(each),
  }))
  if (!items.every(({ id }) => UUID.test(id))) {
    throw changed()
  }
  return items
}

const changed = () =>
  new AppError(
    "list.changed",
    "Senarai ini baru sahaja berubah. Muat semula halaman dan cuba lagi."
  )

function mustApply(isApplied: boolean) {
  if (!isApplied) {
    throw changed()
  }
}

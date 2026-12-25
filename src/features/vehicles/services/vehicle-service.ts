import {
  FUELS,
  SERVICE_KINDS,
  TRANSMISSIONS,
  VEHICLE_KINDS,
} from "../../../infrastructure/database/schema/index.ts"
import { AppError } from "../../../shared/lib/app-error.ts"
import { inMalaysia, isDay } from "../../../shared/lib/format-date.ts"
import { asNewId } from "../../../shared/lib/new-id.ts"
import { isPlainName, tidyName } from "../../../shared/lib/plain-name.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import type { CircleRepository } from "../../circles/repositories/circle-repository.ts"
import { asId, requireMember } from "../../circles/services/access.ts"
import type { CatalogRepository } from "../../system/repositories/catalog-repository.ts"
import { brandTypeOf } from "../lib/brand-type.ts"
import { formatPlate } from "../lib/plate.ts"
import { vehicleStatus } from "../lib/status.ts"
import type { VehicleRepository } from "../repositories/vehicle-repository.ts"
import type {
  ListedVehicle,
  ShareLevel,
  Vehicle,
  VehicleInput,
  VehicleService as ServiceRecord,
  VehicleServiceInput,
  VehicleShare,
} from "../types/vehicle.ts"

const DAY = 24 * 60 * 60_000

type Dependencies = {
  repository: VehicleRepository
  circles: Pick<CircleRepository, "findForUser" | "listForUser">
  catalog: Pick<CatalogRepository, "resolve">
  limiter: {
    allow(key: string, limit: number, windowMs: number): Promise<boolean>
  }
}

export type OpenedVehicle = {
  vehicle: ListedVehicle
  isOwner: boolean
  /** Null when the history is not shared with them. */
  services: ServiceRecord[] | null
  /** For the owner only: see `VehicleRepository.hasConflict`. */
  hasConflict: boolean
}

/** Only the owner changes a vehicle. Only `user` can be trusted. */
export class VehicleService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  async listOwn(user: AuthUser) {
    return withStatus(await this.deps.repository.listOwned(user.id))
  }

  /** What members share with this circle. Empty for outsiders. */
  async listShared(user: AuthUser, circleId: unknown) {
    const { circles, repository } = this.deps
    const circle = await circles.findForUser(asId(circleId), user.id)
    const shared = circle ? await repository.listShared(circle.id) : []
    return withStatus(
      shared.map(({ level, ...vehicle }) =>
        forCircle(vehicle, level === "services")
      )
    )
  }

  /** Undefined unless it is theirs, or shared with a circle they are in. */
  async open(
    user: AuthUser,
    vehicleId: unknown
  ): Promise<OpenedVehicle | undefined> {
    const { repository } = this.deps
    const vehicle = await repository.find(asId(vehicleId))
    if (!vehicle) {
      return undefined
    }
    const isOwner = vehicle.ownerId === user.id
    const levels = isOwner
      ? []
      : await repository.listLevels(vehicle.id, user.id)
    if (!isOwner && !levels.length) {
      return undefined
    }
    const seesServices = isOwner || levels.includes("services")
    const [listed] = withStatus([
      isOwner ? vehicle : forCircle(vehicle, seesServices),
    ])
    return {
      vehicle: listed,
      isOwner,
      services: seesServices ? await repository.listServices(vehicle.id) : null,
      hasConflict: isOwner && (await repository.hasConflict(vehicle.id)),
    }
  }

  /** `newId`: see `asNewId`. */
  async add(user: AuthUser, raw: unknown, newId?: unknown) {
    const id = asNewId(newId)
    const input = await this.parse(raw)
    // Sent again: its own numbers would look taken.
    if ((await this.listOwn(user)).some((vehicle) => vehicle.id === id)) {
      return id
    }
    await this.checkNumbers(user, input, id)
    await this.deps.repository.add(user.id, input, id)
    return id
  }

  async edit(user: AuthUser, vehicleId: unknown, raw: unknown) {
    const vehicle = await this.findOwn(user, vehicleId)
    const input = await this.parse(
      raw,
      await this.deps.repository.listCatalogIds(vehicle.id)
    )
    if (
      input.plate !== vehicle.plate ||
      input.chassisNumber !== vehicle.chassisNumber
    ) {
      await this.checkNumbers(user, input, vehicle.id, vehicle)
    }
    await this.deps.repository.update(vehicle.id, input)
  }

  /**
   * One vehicle is written down once, then shared with every circle that needs
   * it. Only what they can see anyway is named. The limit is against trying
   * out numbers.
   */
  private async checkNumbers(
    user: AuthUser,
    { plate, chassisNumber }: VehicleInput,
    id: string,
    editing?: Vehicle
  ) {
    await this.limit(`vehicle:add:${user.id}`, 30)
    const own = (await this.deps.repository.listOwned(user.id)).find(
      (vehicle) =>
        vehicle.id !== id &&
        (vehicle.plate === plate ||
          (chassisNumber !== null && vehicle.chassisNumber === chassisNumber))
    )
    if (own) {
      throw new AppError(
        "vehicle.duplicate",
        `Nombor ${own.plate === plate ? "plat" : "casis"} ini sudah ada pada ${own.name}. Simpan sekali sahaja, kemudian kongsi dengan setiap circle.`
      )
    }
    const shared =
      plate === editing?.plate
        ? undefined
        : await this.deps.repository.findSharedPlate(user.id, plate)
    if (shared) {
      throw new AppError(
        "vehicle.duplicate",
        `${shared.ownerName} sudah mengongsi kenderaan dengan nombor plat ini dalam ${shared.circleName}.`
      )
    }
  }

  private async parse(raw: unknown, kept?: string[]) {
    const input = parseVehicle(raw)
    const pick = await this.deps.catalog.resolve(
      brandTypeOf(input.kind),
      input,
      kept
    )
    return { ...input, ...pick }
  }

  async remove(user: AuthUser, vehicleId: unknown) {
    const { id } = await this.findOwn(user, vehicleId)
    await this.deps.repository.remove(id)
  }

  /** Every circle the owner is in, and what it sees of this vehicle. */
  async listShares(
    user: AuthUser,
    vehicleId: unknown
  ): Promise<VehicleShare[]> {
    const { id } = await this.findOwn(user, vehicleId)
    const [circles, shares] = await Promise.all([
      this.deps.circles.listForUser(user.id),
      this.deps.repository.listShares(id),
    ])
    return circles.map((circle) => ({
      circleId: circle.id,
      circleName: circle.name,
      level:
        shares.find(({ circleId }) => circleId === circle.id)?.level ?? null,
    }))
  }

  async share(
    user: AuthUser,
    vehicleId: unknown,
    circleId: unknown,
    level: unknown
  ) {
    const vehicle = await this.findOwn(user, vehicleId)
    const { circle } = await requireMember(this.deps.circles, user, circleId)
    if (!isLevel(level)) {
      throw new AppError("vehicle.share.invalid", "Pilihan ini tidak sah.")
    }
    await this.deps.repository.share(vehicle, circle.id, level)
  }

  /** `newId`: see `asNewId`. */
  async addService(
    user: AuthUser,
    vehicleId: unknown,
    raw: unknown,
    newId?: unknown
  ) {
    const { id } = await this.findOwn(user, vehicleId)
    const input = parseService(raw)
    await this.limit(`vehicle:service:${user.id}`, 200)
    await this.deps.repository.addService(id, input, asNewId(newId))
  }

  async editService(
    user: AuthUser,
    vehicleId: unknown,
    serviceId: unknown,
    raw: unknown
  ) {
    const { id } = await this.findOwn(user, vehicleId)
    const input = parseService(raw)
    if (
      !(await this.deps.repository.updateService(id, asId(serviceId), input))
    ) {
      throw notFound()
    }
  }

  async removeService(user: AuthUser, vehicleId: unknown, serviceId: unknown) {
    const { id } = await this.findOwn(user, vehicleId)
    if (!(await this.deps.repository.removeService(id, asId(serviceId)))) {
      throw notFound()
    }
  }

  /** The same answer for a missing vehicle and someone else's. */
  private async findOwn(user: AuthUser, vehicleId: unknown) {
    const vehicle = await this.deps.repository.find(asId(vehicleId))
    if (vehicle?.ownerId !== user.id) {
      throw notFound()
    }
    return vehicle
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

const notFound = () =>
  new AppError("vehicle.not_found", "Rekod ini tidak dijumpai.")

const isLevel = (level: unknown): level is ShareLevel | null =>
  level === null || level === "info" || level === "services"

/** What a circle may see. Those two numbers are enough to clone a vehicle. */
const forCircle = (vehicle: Vehicle, seesServices: boolean): Vehicle => ({
  ...vehicle,
  chassisNumber: null,
  engineNumber: null,
  ...(seesServices ? {} : { lastServiceOn: null, nextServiceOn: null }),
})

function withStatus(vehicles: Vehicle[]): ListedVehicle[] {
  const now = new Date()
  return vehicles.map((vehicle) => ({
    ...vehicle,
    status: vehicleStatus(vehicle, now),
  }))
}

function parseVehicle(raw: unknown): VehicleInput {
  const fields = (raw ?? {}) as Record<string, unknown>
  const name = tidyName(asId(fields.name))
  if (!name || name.length > 80 || !isPlainName(name)) {
    throw new AppError(
      "vehicle.name.invalid",
      "Isi nama kenderaan, tidak lebih 80 aksara dan tanpa simbol khas."
    )
  }
  const plate = formatPlate(asId(fields.plate))
  if (!/^[A-Z0-9][A-Z0-9 /-]{0,14}$/.test(plate)) {
    throw new AppError(
      "vehicle.plate.invalid",
      "Isi nombor plat dengan huruf dan nombor, tidak lebih 15 aksara."
    )
  }
  return {
    name,
    plate,
    roadTaxOn: parseDate(fields.roadTaxOn),
    insuranceOn: parseDate(fields.insuranceOn),
    kind: parseChoice(fields.kind, VEHICLE_KINDS),
    brand: parseText(fields.brand, 40, "Jenama"),
    model: parseText(fields.model, 60, "Model"),
    variant: parseText(fields.variant, 60, "Varian"),
    year: parseYear(fields.year),
    color: parseText(fields.color, 30, "Warna"),
    fuel: fields.fuel === "" ? null : parseChoice(fields.fuel, FUELS),
    transmission:
      fields.transmission === ""
        ? null
        : parseChoice(fields.transmission, TRANSMISSIONS),
    engineCc: parseEngineCc(fields.engineCc),
    chassisNumber: parseSerial(fields.chassisNumber),
    engineNumber: parseSerial(fields.engineNumber),
  }
}

function parseService(raw: unknown): VehicleServiceInput {
  const fields = (raw ?? {}) as Record<string, unknown>
  const servicedOn = parseDate(fields.servicedOn)
  if (!servicedOn || servicedOn > inMalaysia(new Date()).day) {
    throw new AppError(
      "vehicle.date.invalid",
      "Pilih tarikh servis, hari ini atau sebelumnya."
    )
  }
  const nextOn = parseDate(fields.nextOn)
  if (nextOn && nextOn <= servicedOn) {
    throw new AppError(
      "vehicle.date.invalid",
      "Servis seterusnya mesti selepas tarikh servis ini."
    )
  }
  return {
    kind: parseChoice(fields.kind, SERVICE_KINDS),
    servicedOn,
    mileageKm: parseKm(fields.mileage),
    workshop: parseText(fields.workshop, 120, "Bengkel"),
    costSen: parseCost(fields.cost),
    note: parseText(fields.note, 500, "Nota"),
    nextOn,
    nextMileageKm: parseKm(fields.nextMileage),
  }
}

function parseDate(value: unknown) {
  if (value === "") {
    return null
  }
  if (!isDay(value)) {
    throw new AppError("vehicle.date.invalid", "Pilih tarikh yang betul.")
  }
  return value
}

/** As typed, without the commas in "85,000". "180,50" stays, and is refused. */
const asNumber = (value: unknown) => {
  const text = asId(value).trim()
  return /^\d{1,3}(,\d{3})+(\.\d*)?$/.test(text)
    ? text.replaceAll(",", "")
    : text
}

function parseKm(value: unknown) {
  const text = asNumber(value)
  if (!text) {
    return null
  }
  if (!/^\d{1,7}$/.test(text)) {
    throw new AppError(
      "vehicle.mileage.invalid",
      "Isi bacaan odometer dengan nombor sahaja, dalam km."
    )
  }
  return Number(text)
}

function parseCost(value: unknown) {
  const text = asNumber(value)
  if (!text) {
    return null
  }
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(text)) {
    throw new AppError(
      "vehicle.cost.invalid",
      "Isi kos dalam ringgit, contohnya 180.50."
    )
  }
  return Math.round(Number(text) * 100)
}

function parseText(value: unknown, max: number, label: string) {
  // Invisible and direction-changing characters go.
  const text = asId(value)
    .replace(/[\s\p{C}]+/gu, " ")
    .trim()
  if (text.length > max) {
    throw new AppError(
      "vehicle.text.invalid",
      `${label} tidak boleh lebih ${max} aksara.`
    )
  }
  return text || null
}

function parseChoice<T extends string>(value: unknown, choices: readonly T[]) {
  const choice = choices.find((item) => item === value)
  if (!choice) {
    throw new AppError("vehicle.choice.invalid", "Pilih daripada senarai.")
  }
  return choice
}

function parseYear(value: unknown) {
  const text = asId(value).trim()
  if (!text) {
    return null
  }
  // Next year's models are sold this year.
  const latest = Number(inMalaysia(new Date()).day.slice(0, 4)) + 1
  if (!/^\d{4}$/.test(text) || Number(text) < 1900 || Number(text) > latest) {
    throw new AppError(
      "vehicle.year.invalid",
      `Isi tahun antara 1900 dan ${latest}.`
    )
  }
  return Number(text)
}

function parseEngineCc(value: unknown) {
  const text = asNumber(value)
  if (!text) {
    return null
  }
  if (!/^[1-9]\d{1,4}$/.test(text)) {
    throw new AppError(
      "vehicle.engine.invalid",
      "Isi kapasiti enjin dalam cc, contohnya 1329."
    )
  }
  return Number(text)
}

/** A chassis or engine number. */
function parseSerial(value: unknown) {
  const text = asId(value).replace(/\s+/g, "").toUpperCase()
  if (!text) {
    return null
  }
  if (!/^[A-Z0-9*/-]{3,30}$/.test(text)) {
    throw new AppError(
      "vehicle.serial.invalid",
      "Isi nombor casis dan enjin seperti pada geran, huruf dan nombor sahaja."
    )
  }
  return text
}

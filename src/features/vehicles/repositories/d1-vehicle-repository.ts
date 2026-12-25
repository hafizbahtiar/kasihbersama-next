import { and, asc, desc, eq, isNull, ne, sql } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { saveOnce } from "../../../infrastructure/database/save-once.ts"
import {
  circleMembers,
  circles,
  users,
  vehicles,
  vehicleServices,
  vehicleShares,
} from "../../../infrastructure/database/schema/index.ts"
import type {
  ShareLevel,
  StoredVehicle,
  Vehicle,
  VehicleServiceInput,
} from "../types/vehicle.ts"
import type { VehicleRepository } from "./vehicle-repository.ts"

const LAST_SERVICE = sql<string | null>`(
  select max(s.serviced_on) from vehicle_services s
  where s.vehicle_id = "vehicles"."id" and s.kind = 'routine'
)`

/** New tyres must not hide the oil change that is still due. */
const NEXT_SERVICE = sql<string | null>`(
  select min(s.next_on) from vehicle_services s
  where s.vehicle_id = "vehicles"."id" and not exists (
    select 1 from vehicle_services newer
    where newer.vehicle_id = s.vehicle_id and newer.kind = s.kind
      and (newer.serviced_on, newer.created_at) > (s.serviced_on, s.created_at)
  )
)`

/** The listed name as it is now, also when it is switched off. */
const BRAND = sql<string | null>`coalesce("vehicles"."brand", (
  select c.name from vehicle_brands c where c.id = "vehicles"."brand_id"))`
const MODEL = sql<string | null>`coalesce("vehicles"."model", (
  select c.name from vehicle_models c where c.id = "vehicles"."model_id"))`
const VARIANT = sql<string | null>`coalesce("vehicles"."variant", (
  select c.name from vehicle_variants c where c.id = "vehicles"."variant_id"))`

const VEHICLE = {
  id: vehicles.id,
  ownerId: vehicles.ownerId,
  ownerName: users.displayName,
  name: vehicles.name,
  plate: vehicles.plate,
  roadTaxOn: vehicles.roadTaxOn,
  insuranceOn: vehicles.insuranceOn,
  kind: vehicles.kind,
  brand: BRAND,
  model: MODEL,
  variant: VARIANT,
  year: vehicles.year,
  color: vehicles.color,
  fuel: vehicles.fuel,
  transmission: vehicles.transmission,
  engineCc: vehicles.engineCc,
  chassisNumber: vehicles.chassisNumber,
  engineNumber: vehicles.engineNumber,
  lastServiceOn: LAST_SERVICE,
  nextServiceOn: NEXT_SERVICE,
}

export class D1VehicleRepository implements VehicleRepository {
  private readonly db: Database

  constructor(db: Database) {
    this.db = db
  }

  async listOwned(ownerId: string) {
    return this.db
      .select(VEHICLE)
      .from(vehicles)
      .innerJoin(users, eq(users.id, vehicles.ownerId))
      .where(eq(vehicles.ownerId, ownerId))
      .orderBy(asc(vehicles.createdAt))
  }

  async listShared(circleId: string) {
    return this.db
      .select({
        ...VEHICLE,
        // Never for a circle, so not even read.
        chassisNumber: sql<null>`null`,
        engineNumber: sql<null>`null`,
        level: vehicleShares.level,
      })
      .from(vehicleShares)
      .innerJoin(vehicles, eq(vehicles.id, vehicleShares.vehicleId))
      .innerJoin(users, eq(users.id, vehicles.ownerId))
      .where(eq(vehicleShares.circleId, circleId))
      .orderBy(asc(vehicles.name))
  }

  async find(id: string) {
    return this.db
      .select(VEHICLE)
      .from(vehicles)
      .innerJoin(users, eq(users.id, vehicles.ownerId))
      .where(eq(vehicles.id, id))
      .get()
  }

  async findSharedPlate(userId: string, plate: string) {
    return this.db
      .select({ ownerName: users.displayName, circleName: circles.name })
      .from(vehicles)
      .innerJoin(users, eq(users.id, vehicles.ownerId))
      .innerJoin(vehicleShares, eq(vehicleShares.vehicleId, vehicles.id))
      .innerJoin(circles, eq(circles.id, vehicleShares.circleId))
      .innerJoin(circleMembers, eq(circleMembers.circleId, circles.id))
      .where(
        and(
          eq(vehicles.plate, plate),
          ne(vehicles.ownerId, userId),
          eq(circleMembers.userId, userId),
          isNull(circles.deletedAt)
        )
      )
      .limit(1)
      .get()
  }

  async hasConflict(id: string) {
    // By name, whether picked or typed. Left empty, it says nothing.
    const nameOf = (what: "brand" | "model", of: string) =>
      sql.raw(`lower(coalesce(${of}.${what}, (
        select c.name from vehicle_${what}s c where c.id = ${of}.${what}_id)))`)
    const row = await this.db.get(sql`
      select 1 from vehicles mine
      join vehicles other on other.owner_id <> mine.owner_id
        and other.numbers_at > mine.numbers_at
        and (other.plate = mine.plate
          or other.chassis_number = mine.chassis_number)
      where mine.id = ${id} and (
        (other.chassis_number = mine.chassis_number and (
          other.plate <> mine.plate
          or ${nameOf("brand", "other")} <> ${nameOf("brand", "mine")}
          or ${nameOf("model", "other")} <> ${nameOf("model", "mine")}))
        -- Without both chassis numbers it may well be the same vehicle.
        or (other.plate = mine.plate
          and other.chassis_number <> mine.chassis_number))
      limit 1`)
    return Boolean(row)
  }

  async listLevels(id: string, userId: string) {
    const rows = await this.db
      .select({ level: vehicleShares.level })
      .from(vehicleShares)
      .innerJoin(circles, eq(circles.id, vehicleShares.circleId))
      .innerJoin(circleMembers, eq(circleMembers.circleId, circles.id))
      .where(
        and(
          eq(vehicleShares.vehicleId, id),
          eq(circleMembers.userId, userId),
          isNull(circles.deletedAt)
        )
      )
    return rows.map(({ level }) => level)
  }

  async listServices(vehicleId: string) {
    return this.db
      .select({
        id: vehicleServices.id,
        kind: vehicleServices.kind,
        servicedOn: vehicleServices.servicedOn,
        mileageKm: vehicleServices.mileageKm,
        workshop: vehicleServices.workshop,
        costSen: vehicleServices.costSen,
        note: vehicleServices.note,
        nextOn: vehicleServices.nextOn,
        nextMileageKm: vehicleServices.nextMileageKm,
      })
      .from(vehicleServices)
      .where(eq(vehicleServices.vehicleId, vehicleId))
      .orderBy(
        desc(vehicleServices.servicedOn),
        desc(vehicleServices.createdAt)
      )
  }

  async listShares(vehicleId: string) {
    return this.db
      .select({ circleId: vehicleShares.circleId, level: vehicleShares.level })
      .from(vehicleShares)
      .where(eq(vehicleShares.vehicleId, vehicleId))
  }

  async add(ownerId: string, vehicle: StoredVehicle, id: string) {
    await saveOnce(
      this.db,
      { table: vehicles, id, isOwn: eq(vehicles.ownerId, ownerId) },
      async () => {
        await this.db.insert(vehicles).values({ id, ownerId, ...vehicle })
      },
      undefined
    )
  }

  async listCatalogIds(id: string) {
    const row = await this.db
      .select({
        brandId: vehicles.brandId,
        modelId: vehicles.modelId,
        variantId: vehicles.variantId,
      })
      .from(vehicles)
      .where(eq(vehicles.id, id))
      .get()
    return Object.values(row ?? {}).filter((it) => it !== null)
  }

  async update(id: string, vehicle: StoredVehicle) {
    const { plate, chassisNumber } = vehicle
    await this.db
      .update(vehicles)
      .set({
        ...vehicle,
        numbersAt: sql`case when ${vehicles.plate} = ${plate}
          and ${vehicles.chassisNumber} is ${chassisNumber}
          then ${vehicles.numbersAt} else ${Date.now()} end`,
      })
      .where(eq(vehicles.id, id))
  }

  async remove(id: string) {
    await this.db.delete(vehicles).where(eq(vehicles.id, id))
  }

  async share(
    { id: vehicleId, ownerId }: Vehicle,
    circleId: string,
    level: ShareLevel | null
  ) {
    if (!level) {
      await this.db
        .delete(vehicleShares)
        .where(
          and(
            eq(vehicleShares.vehicleId, vehicleId),
            eq(vehicleShares.circleId, circleId)
          )
        )
      return
    }
    await this.db
      .insert(vehicleShares)
      .values({ circleId, vehicleId, ownerId, level })
      .onConflictDoUpdate({
        target: [vehicleShares.circleId, vehicleShares.vehicleId],
        set: { level },
      })
  }

  async addService(
    vehicleId: string,
    service: VehicleServiceInput,
    id: string
  ) {
    await saveOnce(
      this.db,
      {
        table: vehicleServices,
        id,
        isOwn: eq(vehicleServices.vehicleId, vehicleId),
      },
      async () => {
        await this.db
          .insert(vehicleServices)
          .values({ id, vehicleId, ...service })
      },
      undefined
    )
  }

  async updateService(
    vehicleId: string,
    id: string,
    service: VehicleServiceInput
  ) {
    const rows = await this.db
      .update(vehicleServices)
      .set(service)
      .where(this.isService(vehicleId, id))
      .returning({ id: vehicleServices.id })
    return rows.length > 0
  }

  async removeService(vehicleId: string, id: string) {
    const rows = await this.db
      .delete(vehicleServices)
      .where(this.isService(vehicleId, id))
      .returning({ id: vehicleServices.id })
    return rows.length > 0
  }

  private isService(vehicleId: string, id: string) {
    return and(
      eq(vehicleServices.vehicleId, vehicleId),
      eq(vehicleServices.id, id)
    )
  }
}

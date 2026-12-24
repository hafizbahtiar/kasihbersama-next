import { and, asc, desc, eq, isNull, sql } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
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
      .select({ ...VEHICLE, level: vehicleShares.level })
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

  async add(ownerId: string, vehicle: StoredVehicle) {
    const id = crypto.randomUUID()
    await this.db.insert(vehicles).values({ id, ownerId, ...vehicle })
    return id
  }

  async update(id: string, vehicle: StoredVehicle) {
    await this.db.update(vehicles).set(vehicle).where(eq(vehicles.id, id))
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

  async addService(vehicleId: string, service: VehicleServiceInput) {
    await this.db.insert(vehicleServices).values({ vehicleId, ...service })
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

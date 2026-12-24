import type {
  ShareLevel,
  StoredVehicle,
  Vehicle,
  VehicleService,
  VehicleServiceInput,
} from "../types/vehicle.ts"

/** Checks no rights: the service does that first. */
export interface VehicleRepository {
  listOwned(ownerId: string): Promise<Vehicle[]>
  listShared(circleId: string): Promise<(Vehicle & { level: ShareLevel })[]>
  find(id: string): Promise<Vehicle | undefined>
  /** What `userId` may see of it through the circles both are in. */
  listLevels(id: string, userId: string): Promise<ShareLevel[]>
  listServices(vehicleId: string): Promise<VehicleService[]>
  listShares(
    vehicleId: string
  ): Promise<{ circleId: string; level: ShareLevel }[]>

  add(ownerId: string, vehicle: StoredVehicle): Promise<string>
  update(id: string, vehicle: StoredVehicle): Promise<void>
  /** With its history and sharing. */
  remove(id: string): Promise<void>
  /** Null stops sharing. Fails when the owner is not a member. */
  share(
    vehicle: Vehicle,
    circleId: string,
    level: ShareLevel | null
  ): Promise<void>

  addService(vehicleId: string, service: VehicleServiceInput): Promise<void>
  /** False when that vehicle has no such service. */
  updateService(
    vehicleId: string,
    id: string,
    service: VehicleServiceInput
  ): Promise<boolean>
  removeService(vehicleId: string, id: string): Promise<boolean>
}

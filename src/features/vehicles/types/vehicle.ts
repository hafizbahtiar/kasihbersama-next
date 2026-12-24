import type {
  FUELS,
  SERVICE_KINDS,
  TRANSMISSIONS,
  VEHICLE_KINDS,
} from "../../../infrastructure/database/schema/personal.ts"

import type { CatalogPick } from "../../system/types/system.ts"

export type VehicleKind = (typeof VEHICLE_KINDS)[number]
export type Fuel = (typeof FUELS)[number]
export type Transmission = (typeof TRANSMISSIONS)[number]
export type ServiceKind = (typeof SERVICE_KINDS)[number]

/** `info` is the name, plate and dates. `services` adds the history. */
export type ShareLevel = "info" | "services"

export type Vehicle = {
  id: string
  ownerId: string
  ownerName: string
  name: string
  plate: string
  /** The last day each is valid, as `YYYY-MM-DD`. */
  roadTaxOn: string | null
  insuranceOn: string | null
  kind: VehicleKind
  brand: string | null
  model: string | null
  variant: string | null
  year: number | null
  color: string | null
  fuel: Fuel | null
  transmission: Transmission | null
  engineCc: number | null
  /** Null for everyone but the owner. */
  chassisNumber: string | null
  engineNumber: string | null
  /** The latest routine service. Null when there is none, or not shared. */
  lastServiceOn: string | null
  /** The first one due. Only the latest record of each kind counts. */
  nextServiceOn: string | null
}

export type VehicleStatus = "expired" | "soon" | "ok" | "unknown"
export type ListedVehicle = Vehicle & { status: VehicleStatus }

export type VehicleInput = Omit<
  Vehicle,
  "id" | "ownerId" | "ownerName" | "lastServiceOn" | "nextServiceOn"
>

/** As stored: a listed brand, model or variant is only its id. */
export type StoredVehicle = VehicleInput & CatalogPick

export type VehicleService = {
  id: string
  kind: ServiceKind
  servicedOn: string
  mileageKm: number | null
  workshop: string | null
  costSen: number | null
  note: string | null
  nextOn: string | null
  nextMileageKm: number | null
}
export type VehicleServiceInput = Omit<VehicleService, "id">

/** What the forms send: text as typed, empty for nothing. */
export type VehicleForm = Record<keyof VehicleInput, string>
export type VehicleServiceForm = Record<
  | "kind"
  | "servicedOn"
  | "mileage"
  | "workshop"
  | "cost"
  | "note"
  | "nextOn"
  | "nextMileage",
  string
>

export type VehicleShare = {
  circleId: string
  circleName: string
  level: ShareLevel | null
}

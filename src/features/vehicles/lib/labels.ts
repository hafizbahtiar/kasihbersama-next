import type {
  Fuel,
  ServiceKind,
  Transmission,
  VehicleKind,
} from "../types/vehicle.ts"

export const VEHICLE_KIND_LABELS: Record<VehicleKind, string> = {
  car: "Kereta",
  suv: "SUV",
  mpv: "MPV",
  pickup: "Pikap",
  van: "Van",
  motorcycle: "Motosikal",
  lorry: "Lori",
  other: "Lain-lain",
}

export const FUEL_LABELS: Record<Fuel, string> = {
  petrol: "Petrol",
  diesel: "Diesel",
  hybrid: "Hibrid",
  electric: "Elektrik",
}

export const TRANSMISSION_LABELS: Record<Transmission, string> = {
  auto: "Automatik",
  manual: "Manual",
}

export const SERVICE_KIND_LABELS: Record<ServiceKind, string> = {
  routine: "Servis berkala",
  tyres: "Tayar",
  brakes: "Brek",
  battery: "Bateri",
  aircond: "Penyaman udara",
  repair: "Pembaikan",
  other: "Lain-lain",
}

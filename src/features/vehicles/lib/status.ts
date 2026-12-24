import { inMalaysia } from "../../../shared/lib/format-date.ts"
import type { Vehicle, VehicleStatus } from "../types/vehicle.ts"

const SOON_MS = 30 * 24 * 60 * 60_000

/** The most urgent of its dates. The last valid day itself has not expired. */
export function vehicleStatus(
  {
    roadTaxOn,
    insuranceOn,
    nextServiceOn,
  }: Pick<Vehicle, "roadTaxOn" | "insuranceOn" | "nextServiceOn">,
  now: Date
): VehicleStatus {
  const today = inMalaysia(now).day
  const soon = inMalaysia(new Date(now.getTime() + SOON_MS)).day
  const papers = [roadTaxOn, insuranceOn].filter((day) => day !== null)
  const all = nextServiceOn ? [...papers, nextServiceOn] : papers
  if (papers.some((day) => day < today)) {
    return "expired"
  }
  if (all.some((day) => day <= soon)) {
    return "soon"
  }
  return all.length ? "ok" : "unknown"
}

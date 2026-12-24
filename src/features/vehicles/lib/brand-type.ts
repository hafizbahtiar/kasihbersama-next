import type { BrandType } from "../../system/types/system.ts"
import type { VehicleKind } from "../types/vehicle.ts"

/** Which of the two brand lists a kind of vehicle picks from. */
export const brandTypeOf = (kind: VehicleKind): BrandType =>
  kind === "motorcycle" ? "motorcycle" : "car"

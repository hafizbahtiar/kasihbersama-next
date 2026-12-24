import {
  StatusChip,
  type StatusTone,
} from "@/shared/components/feedback/status-chip"

import type { VehicleStatus } from "../types/vehicle"

export const VEHICLE_STATUS: Record<
  VehicleStatus,
  { label: string; tone: StatusTone }
> = {
  expired: { label: "Tamat tempoh", tone: "critical" },
  soon: { label: "Perlu perhatian", tone: "attention" },
  ok: { label: "Teratur", tone: "positive" },
  unknown: { label: "Tiada tarikh", tone: "neutral" },
}

export function VehicleStatusChip({ status }: { status: VehicleStatus }) {
  return <StatusChip {...VEHICLE_STATUS[status]} />
}

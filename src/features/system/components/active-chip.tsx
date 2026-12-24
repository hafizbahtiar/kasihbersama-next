import { StatusChip } from "@/shared/components/feedback/status-chip"

export const ACTIVE_FILTER = {
  columnId: "status",
  label: "Status",
  options: [
    { value: "active", label: "Aktif" },
    { value: "inactive", label: "Tidak aktif" },
  ],
}

/** The filter compares text, so the column holds this. */
export const activeStatus = ({ isActive }: { isActive: boolean }) =>
  isActive ? "active" : "inactive"

export const ActiveChip = ({ status }: { status: string }) =>
  status === "active" ? (
    <StatusChip tone="positive" label="Aktif" />
  ) : (
    <StatusChip label="Tidak aktif" />
  )

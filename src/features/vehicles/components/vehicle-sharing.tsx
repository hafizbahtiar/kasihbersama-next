"use client"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"

import { shareVehicleAction } from "../actions/vehicle-actions"
import type { ShareLevel, VehicleShare } from "../types/vehicle"

const NONE = "none"
const LEVELS: { value: ShareLevel | typeof NONE; label: string }[] = [
  { value: NONE, label: "Tidak dikongsi" },
  { value: "info", label: "Maklumat sahaja" },
  { value: "services", label: "Maklumat dan servis" },
]

export function VehicleSharing({
  vehicleId,
  shares,
}: {
  vehicleId: string
  shares: VehicleShare[]
}) {
  const { run, isBusy } = useQuickAction()

  return (
    <Card>
      <CardHeader>
        <CardTitle>Kongsi dengan circle</CardTitle>
        <CardDescription>
          {shares.length
            ? "Ahli circle boleh melihat, tetapi hanya anda boleh mengubahnya."
            : "Anda belum menyertai mana-mana circle."}
        </CardDescription>
      </CardHeader>
      {shares.length ? (
        <CardContent>
          <ul className="divide-y">
            {shares.map(({ circleId, circleName, level }) => (
              <li
                key={circleId}
                className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-3 first:pt-0 last:pb-0"
              >
                <span
                  title={circleName}
                  className="max-w-full min-w-0 truncate font-medium"
                >
                  {circleName}
                </span>
                <Select
                  aria-label={`Kongsi dengan ${circleName}`}
                  className="w-52"
                  isDisabled={isBusy}
                  value={level ?? NONE}
                  onChange={(choice) => {
                    const next = choice === NONE ? null : (choice as ShareLevel)
                    if (next !== level) {
                      void run(
                        () =>
                          unwrap(shareVehicleAction(vehicleId, circleId, next)),
                        next
                          ? `Dikongsi dengan ${circleName}.`
                          : `Tidak lagi dikongsi dengan ${circleName}.`
                      )
                    }
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LEVELS.map(({ value, label }) => (
                      <SelectItem key={value} id={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </li>
            ))}
          </ul>
        </CardContent>
      ) : null}
    </Card>
  )
}

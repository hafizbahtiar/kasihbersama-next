"use client"

import { Card, CardContent } from "@/shared/components/ui/card"
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/shared/components/ui/progress"

export type Usage = { label: string; used: number; limit: number }

export function UsageList({ usages }: { usages: Usage[] }) {
  return (
    <Card>
      <CardContent className="space-y-6">
        {usages.map(({ label, used, limit }) => (
          <Progress
            key={label}
            value={Math.min(used, limit)}
            maxValue={limit}
            valueLabel={`${used} daripada ${limit}`}
          >
            <ProgressLabel>{label}</ProgressLabel>
            <ProgressValue />
          </Progress>
        ))}
      </CardContent>
    </Card>
  )
}

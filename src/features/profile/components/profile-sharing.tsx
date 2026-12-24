"use client"

import { Card, CardContent } from "@/shared/components/ui/card"
import { Switch } from "@/shared/components/ui/switch"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"

import { shareProfileAction } from "../actions/profile-actions"
import type { ProfileShare, ShareableField } from "../types/profile"

const FIELDS: { field: ShareableField; label: string }[] = [
  { field: "phone", label: "Telefon" },
  { field: "birthDate", label: "Tarikh lahir" },
]

const ROW = "grid grid-cols-[minmax(0,1fr)_3.5rem_5.5rem] items-center gap-x-4"

export function ProfileSharing({ shares }: { shares: ProfileShare[] }) {
  const { run, isBusy } = useQuickAction()

  return (
    <Card>
      <CardContent>
        {shares.length ? (
          <>
            {/* Each switch says all of this by itself to a screen reader. */}
            <div
              aria-hidden
              className={`${ROW} border-b pb-3 text-muted-foreground`}
            >
              <span>Circle</span>
              {FIELDS.map(({ field, label }) => (
                <span key={field} className="text-center">
                  {label}
                </span>
              ))}
            </div>
            <ul className="divide-y">
              {shares.map((share) => (
                <li key={share.circleId} className={`${ROW} py-3 last:pb-0`}>
                  <span className="font-medium wrap-break-word">
                    {share.circleName}
                  </span>
                  {FIELDS.map(({ field, label }) => (
                    <Switch
                      key={field}
                      className="justify-self-center"
                      aria-label={`Kongsi ${label.toLowerCase()} dengan ${share.circleName}`}
                      isSelected={share[field]}
                      isDisabled={isBusy}
                      onChange={(isShared) =>
                        void run(
                          () =>
                            unwrap(
                              shareProfileAction(
                                share.circleId,
                                field,
                                isShared
                              )
                            ),
                          isShared
                            ? `${label} dikongsi dengan ${share.circleName}.`
                            : `${label} tidak lagi dikongsi dengan ${share.circleName}.`
                        )
                      }
                    />
                  ))}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-muted-foreground">
            Anda belum menyertai mana-mana circle.
          </p>
        )}
      </CardContent>
    </Card>
  )
}

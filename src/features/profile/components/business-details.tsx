"use client"

import { useState } from "react"

import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { StatusChip } from "@/shared/components/feedback/status-chip"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent, CardFooter } from "@/shared/components/ui/card"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"
import { formatDate } from "@/shared/lib/format-date"

import {
  checkTaxProfileAction,
  getTaxProfileAction,
} from "../actions/tax-profile-actions"
import { useWholeTaxProfile } from "../hooks/use-whole-tax-profile"
import type { SavedAddress } from "../types/profile"
import type { TaxProfile, TaxProfileSummary } from "../types/tax-profile"
import { copyTaxProfile } from "./copy-tax-profile"
import { TaxProfileDialog } from "./tax-profile-dialog"

const EMPTY = "Belum diisi"

/** What a seller asks for to issue an e-invoice to this business. */
export function BusinessDetails({
  business,
  addresses,
  canCheck,
}: {
  business: TaxProfileSummary
  addresses: SavedAddress[]
  /** Whether LHDN can be asked. */
  canCheck: boolean
}) {
  const { run, isBusy } = useQuickAction()
  const [editing, setEditing] = useState<TaxProfile>()
  const { open, isOpening } = useWholeTaxProfile(setEditing)
  const { name, tin, idNumber, address, hasBoth, isReadable, checkedAt } =
    business
  const numberOf = (value: string) =>
    isReadable ? value || EMPTY : "Isi semula"

  return (
    <>
      <Card>
        <CardContent>
          <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            {[
              { label: "Nama perniagaan", value: name },
              { label: "TIN", value: numberOf(tin) },
              { label: "No. pendaftaran SSM", value: numberOf(idNumber) },
              { label: "Alamat", value: address || EMPTY },
            ].map(({ label, value }) => (
              <div key={label} className="min-w-0">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-medium wrap-anywhere">{value}</dd>
              </div>
            ))}
            {canCheck && hasBoth ? (
              <div>
                <dt className="text-muted-foreground">LHDN</dt>
                <dd>
                  {checkedAt ? (
                    <StatusChip
                      tone="positive"
                      label={`Sepadan, ${formatDate(checkedAt)}`}
                    />
                  ) : (
                    <StatusChip label="Belum disemak" />
                  )}
                </dd>
              </div>
            ) : null}
          </dl>
          {hasBoth ? null : (
            <p className="mt-4 text-muted-foreground">
              Penjual memerlukan TIN dan nombor SSM untuk mengeluarkan e-Invois
              atas nama perniagaan ini.
            </p>
          )}
        </CardContent>
        <CardFooter className="flex-wrap gap-2">
          <Button
            variant="outline"
            isDisabled={isBusy || isOpening}
            onPress={() => void open(business.id)}
          >
            Sunting
          </Button>
          <Button
            variant="outline"
            onPress={() =>
              void copyTaxProfile(unwrap(getTaxProfileAction(business.id)))
            }
          >
            Salin untuk penjual
          </Button>
          {canCheck && hasBoth && !checkedAt ? (
            <Button
              variant="outline"
              isDisabled={isBusy}
              onPress={() =>
                void run(
                  () => unwrap(checkTaxProfileAction(business.id)),
                  "TIN dan nombor pengenalan sepadan dalam rekod LHDN."
                )
              }
            >
              Semak dengan LHDN
            </Button>
          ) : null}
        </CardFooter>
      </Card>
      <DialogPresence>
        {editing ? (
          <TaxProfileDialog
            editing={editing}
            addresses={addresses}
            canChangeType={false}
            onClose={() => setEditing(undefined)}
          />
        ) : null}
      </DialogPresence>
    </>
  )
}

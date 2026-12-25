"use client"

import { useRef, useState } from "react"
import { CameraIcon } from "lucide-react"

import { testReceiptAction } from "@/features/tasks/actions/receipt-actions"
import { categoryLabel, isCategory } from "@/features/tasks/lib/categories"
import {
  describeDetails,
  parseDetails,
} from "@/features/tasks/lib/receipt-details"
import { RECEIPT_JPEG } from "@/features/tasks/lib/receipt-jpeg"
import type { AiChoice } from "@/infrastructure/ai/models"
import { Button } from "@/shared/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldTitle,
} from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"
import { useSubmit } from "@/shared/hooks/use-submit"
import { unwrap } from "@/shared/lib/action-result"
import { messageForError } from "@/shared/lib/app-error"
import { formatDay } from "@/shared/lib/format-date"
import { makeJpeg } from "@/shared/lib/make-jpeg"

import { TestResult } from "./test-result"

const run = (choice: AiChoice, picture: Blob) =>
  unwrap(testReceiptAction(choice, picture))

type Result = Awaited<ReturnType<typeof run>>

/** Reads one picture with `choice`, saving neither. A result belongs to it. */
export function ReceiptModelTest({ choice }: { choice: AiChoice }) {
  const input = useRef<HTMLInputElement>(null)
  const [result, setResult] = useState<Result>()
  const { submit, isSubmitting, error } = useSubmit()

  return (
    <Field>
      <FieldTitle>Uji sebelum simpan</FieldTitle>
      <FieldDescription>
        Gambar dihantar kepada pembekal dan tidak disimpan di sini. Setiap ujian
        dikira dalam had 20 bacaan sehari.
      </FieldDescription>
      <Button
        variant="outline"
        className="w-auto! self-start"
        isDisabled={isSubmitting}
        onPress={() => input.current?.click()}
      >
        <CameraIcon data-icon="inline-start" />
        {isSubmitting ? "Menguji..." : "Uji dengan gambar resit"}
      </Button>
      {/* No name: it is not part of the setting. */}
      <Input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label="Gambar resit untuk ujian"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ""
          if (!file) {
            return
          }
          setResult(undefined)
          void submit(async () => {
            const picture = await makeJpeg(file, RECEIPT_JPEG)
            setResult(await run(choice, picture))
          })
        }}
      />
      <div aria-live="polite" className="empty:hidden">
        {isSubmitting ? (
          <TestResult status="testing">Membaca gambar.</TestResult>
        ) : error ? (
          <TestResult status="failed">{messageForError(error)}</TestResult>
        ) : result ? (
          <Outcome {...result} />
        ) : null}
      </div>
    </Field>
  )
}

function Outcome({ draft, milliseconds }: Result) {
  const found = [
    ["Jumlah", draft.amount && `RM ${draft.amount}`],
    ["Kedai", draft.title],
    ["Tarikh", draft.paidOn && formatDay(draft.paidOn)],
    ["Jenis", isCategory(draft.category) && categoryLabel(draft.category)],
    [
      "Barang",
      draft.items
        .map(({ name, quantity, price }) =>
          [name, `${quantity} x ${price || "?"}`].join(", ")
        )
        .join("; "),
    ],
  ] as const
  const missing = [
    draft.amount ? "" : "jumlah",
    draft.title ? "" : "kedai",
    draft.paidOn ? "" : "tarikh",
  ].filter(Boolean)
  const details = parseDetails(draft.details)
  return (
    <div className="space-y-2 rounded-lg border p-3 text-sm">
      <TestResult
        status={missing.length || draft.warning ? "partial" : "success"}
      >
        Dijawab dalam {(milliseconds / 1000).toFixed(1)} saat.
        {missing.length
          ? ` Tidak dapat dibaca: ${missing.join(", ")}.`
          : null}{" "}
        {draft.warning}
      </TestResult>
      <dl className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-x-3 gap-y-1 [&_dd]:wrap-anywhere [&_dt]:text-muted-foreground">
        {[...found, ...(details ? describeDetails(details) : [])].map(
          ([label, value], index) => (
            <div key={index} className="contents">
              <dt>{label}</dt>
              <dd>{value || "Tidak dapat dibaca"}</dd>
            </div>
          )
        )}
      </dl>
    </div>
  )
}

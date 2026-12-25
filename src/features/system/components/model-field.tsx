"use client"

import { useId, useState } from "react"
import { ActivityIcon } from "lucide-react"

import {
  DEFAULT_CHOICE,
  modelsFor,
  type AiChoice,
  type AiUse,
} from "@/infrastructure/ai/models"
import { ErrorBanner } from "@/shared/components/feedback/error-banner"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import { Field, FieldLabel } from "@/shared/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import { useSubmit } from "@/shared/hooks/use-submit"
import { unwrap } from "@/shared/lib/action-result"
import { messageForError } from "@/shared/lib/app-error"

import { checkAiHealthAction } from "../actions/system-actions"
import type { AiHealth } from "../types/system"
import { TestChip, TestResult } from "./test-result"

/** Picks a model, showing which ones answer right now. */
export function ModelField({
  use,
  choice,
  onChange,
}: {
  use: AiUse
  choice: AiChoice
  onChange: (model: string) => void
}) {
  const labelId = useId()
  const [health, setHealth] = useState<Record<string, AiHealth>>({})
  const list = useSubmit()
  const single = useSubmit()
  const models = modelsFor(use, choice.provider)
  const current = models.find(({ id }) => id === choice.model)
  const result = health[choice.model]
  const isChecking = list.isSubmitting || single.isSubmitting
  const error = single.error ?? list.error

  async function check(only?: AiChoice) {
    const results = await unwrap(checkAiHealthAction(use, only))
    setHealth((known) => ({
      ...known,
      ...Object.fromEntries(results.map((entry) => [entry.model, entry])),
    }))
  }

  return (
    <Field>
      <FieldLabel id={labelId}>Model</FieldLabel>
      <div className="flex gap-2">
        <Select
          name="model"
          className="min-w-0 flex-1"
          aria-labelledby={labelId}
          value={choice.model}
          onChange={(id) => onChange(String(id))}
          onOpenChange={(isOpen) => {
            // Asked only once someone looks, as every answer is paid for.
            if (isOpen && !isChecking && models.some(({ id }) => !health[id])) {
              void list.submit(() => check())
            }
          }}
        >
          <SelectTrigger className="w-full">
            <SelectValue>{() => current?.name}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {models.map(({ id, name }) => (
              <SelectItem key={id} id={id} textValue={name}>
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  <span className="truncate">{name}</span>
                  {id === DEFAULT_CHOICE.model ? (
                    <Badge variant="secondary">Asal</Badge>
                  ) : null}
                </span>
                <HealthChip health={health[id]} isBusy={list.isSubmitting} />
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          variant="outline"
          isDisabled={isChecking}
          onPress={() => void single.submit(() => check(choice))}
        >
          <ActivityIcon data-icon="inline-start" />
          {isChecking ? "Menyemak..." : "Semak model"}
        </Button>
      </div>
      <div aria-live="polite" className="text-sm text-muted-foreground">
        {isChecking ? (
          <TestResult status="testing">Menunggu jawapan.</TestResult>
        ) : !result ? (
          "Semakan menghantar satu soalan pendek, tanpa gambar atau data sesiapa."
        ) : result.problem ? (
          <TestResult status="failed">{result.problem}</TestResult>
        ) : (
          <TestResult status="success">
            Menjawab dalam {seconds(result)} saat.
          </TestResult>
        )}
      </div>
      {error && !isChecking ? (
        <ErrorBanner title="Tidak disemak" message={messageForError(error)} />
      ) : null}
    </Field>
  )
}

const seconds = ({ milliseconds }: AiHealth) => (milliseconds / 1000).toFixed(1)

function HealthChip({
  health,
  isBusy,
}: {
  health?: AiHealth
  isBusy: boolean
}) {
  if (!health) {
    return isBusy ? <TestChip status="testing" /> : null
  }
  return (
    <>
      {health.problem ? null : (
        <span className="text-muted-foreground tabular-nums">
          {seconds(health)} saat
        </span>
      )}
      <TestChip status={health.problem ? "failed" : "success"} />
    </>
  )
}

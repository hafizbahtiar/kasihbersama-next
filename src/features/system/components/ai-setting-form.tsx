"use client"

import { useId, useState } from "react"
import { toast } from "sonner"

import type { AiReasoning } from "@/infrastructure/ai/ai-model"
import {
  AI_PROVIDERS,
  AI_USES,
  DEFAULT_CHOICE,
  FACTS_CHECKED_ON,
  modelsFor,
  type AiChoice,
  type AiProvider,
  type AiSetting,
  type AiUse,
} from "@/infrastructure/ai/models"
import { FormDialog } from "@/shared/components/dialog/form-dialog"
import { ChoiceField } from "@/shared/components/form/choice-field"
import { Button } from "@/shared/components/ui/button"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from "@/shared/components/ui/field"
import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group"
import { Switch } from "@/shared/components/ui/switch"
import { unwrap } from "@/shared/lib/action-result"
import { formatDay } from "@/shared/lib/format-date"

import { saveAiSettingAction } from "../actions/system-actions"
import { reasoningLabel } from "../lib/ai"
import { ModelField } from "./model-field"
import { ReceiptModelTest } from "./receipt-model-test"

const dollars = (amount: number) => `$${amount.toFixed(2)}`
const tokens = new Intl.NumberFormat("ms-MY", { maximumFractionDigits: 2 })

export function AiSettingForm({
  use,
  setting,
  onClose,
  onSaved,
}: {
  use: AiUse
  setting: AiSetting
  onClose: () => void
  onSaved: () => void
}) {
  const labelId = useId()
  const [isActive, setIsActive] = useState(setting.isActive)
  const [choice, setChoice] = useState<AiChoice>({
    provider: setting.provider,
    model: setting.model,
    reasoning: setting.reasoning,
  })
  const models = modelsFor(use, choice.provider)
  const facts = models.find(({ id }) => id === choice.model) ?? models[0]

  /** Keeps the level when the new model has it too. */
  function pick(provider: AiProvider, id: string) {
    const offered = modelsFor(use, provider)
    const next = offered.find((model) => model.id === id) ?? offered[0]
    setChoice({
      provider,
      model: next.id,
      reasoning: next.reasoning.includes(choice.reasoning)
        ? choice.reasoning
        : next.reasoning[0],
    })
  }

  return (
    <FormDialog
      title={AI_USES[use].title}
      description={AI_USES[use].description}
      submitLabel="Simpan"
      errorTitle="Tidak disimpan"
      sheet={{ id: "ai-setting", width: 580, min: 440, max: 800 }}
      onClose={onClose}
      onSubmit={async () => {
        await unwrap(saveAiSettingAction(use, { ...choice, isActive }))
        toast.success("Tetapan AI disimpan.")
        onSaved()
      }}
    >
      <Field orientation="horizontal">
        <FieldContent>
          <FieldTitle id={`${labelId}-active`}>Hidupkan ciri ini</FieldTitle>
          <FieldDescription>
            Jika dimatikan, orang mengisi borang sendiri.
          </FieldDescription>
        </FieldContent>
        <Switch
          name="isActive"
          aria-labelledby={`${labelId}-active`}
          isSelected={isActive}
          onChange={setIsActive}
        />
      </Field>
      <ChoiceField
        key={choice.provider}
        label="Pembekal"
        name="provider"
        defaultValue={choice.provider}
        options={Object.entries(AI_PROVIDERS).map(([value, { name }]) => ({
          value,
          label: name,
        }))}
        onChange={(provider) => pick(provider as AiProvider, choice.model)}
      />
      <ModelField
        // What answered belongs to one provider's list.
        key={`${choice.provider} model`}
        use={use}
        choice={choice}
        onChange={(model) => pick(choice.provider, model)}
      />
      <Field>
        <FieldTitle id={`${labelId}-reasoning`}>Tahap berfikir</FieldTitle>
        <RadioGroup
          name="reasoning"
          aria-labelledby={`${labelId}-reasoning`}
          className="flex flex-wrap"
          value={choice.reasoning}
          onChange={(level) =>
            setChoice({ ...choice, reasoning: level as AiReasoning })
          }
        >
          {facts.reasoning.map((level) => (
            <FieldLabel key={level} className="w-auto!">
              <Field orientation="horizontal" className="py-2!">
                <RadioGroupItem
                  value={level}
                  aria-label={reasoningLabel(level)}
                />
                <FieldTitle>{reasoningLabel(level)}</FieldTitle>
              </Field>
            </FieldLabel>
          ))}
        </RadioGroup>
        <FieldDescription aria-live="polite">
          {choice.reasoning === "off"
            ? "Paling cepat dan murah. Sesuai untuk menyalin apa yang tercetak."
            : facts.reasoning.includes("off")
              ? "Lebih lambat dan lebih mahal, kerana berfikir dikira sebagai token keluar."
              : "Model ini sentiasa berfikir, jadi tiada pilihan “Tanpa berfikir”."}
        </FieldDescription>
      </Field>
      <section
        aria-label={facts.name}
        className="space-y-3 rounded-lg bg-muted p-4 text-sm"
      >
        <h3 className="font-medium">{facts.name}</h3>
        <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[8rem_minmax(0,1fr)] [&_dd]:wrap-anywhere [&_dt]:text-muted-foreground">
          <dt>ID model</dt>
          <dd>{facts.id}</dd>
          <dt>Input</dt>
          <dd>{facts.readsImages ? "Teks dan gambar" : "Teks sahaja"}</dd>
          <dt>Harga (USD)</dt>
          <dd>
            {dollars(facts.price.input)} masuk, {dollars(facts.price.output)}{" "}
            keluar bagi 1 juta token.
            {facts.price.note ? ` ${facts.price.note}.` : null}
          </dd>
          <dt>Had bacaan</dt>
          <dd>{tokens.format(facts.contextTokens / 1_000_000)} juta token</dd>
          <dt>Pelan minimum</dt>
          <dd>{facts.plan}</dd>
          <dt>Masa menjawab</dt>
          <dd>{facts.speed ?? "Belum diukur"}</dd>
          <dt>Privasi</dt>
          <dd>
            Setiap permintaan melarang pembekal menyimpan data atau melatih
            model dengannya. Harga sebenar mungkin sedikit lebih tinggi
            kerananya.
          </dd>
        </dl>
        <p className="text-muted-foreground">
          Daripada laman {AI_PROVIDERS[choice.provider].name}, disemak{" "}
          {formatDay(FACTS_CHECKED_ON)}.
        </p>
      </section>
      {use === "receipt" ? (
        <ReceiptModelTest
          key={`${choice.model} ${choice.reasoning}`}
          choice={choice}
        />
      ) : null}
      <Button
        variant="outline"
        className="self-start"
        onPress={() => setChoice(DEFAULT_CHOICE)}
      >
        Kembali ke asal
      </Button>
    </FormDialog>
  )
}

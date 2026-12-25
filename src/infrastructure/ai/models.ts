import type { AiReasoning } from "./ai-model.ts"

/** Copied from each model's page on commandcode.ai/models, on this day. */
export const FACTS_CHECKED_ON = "2026-12-25"

type AiModelFacts = {
  id: string
  name: string
  /** What it accepts, least first. Without "off", it always thinks. */
  reasoning: readonly [AiReasoning, ...AiReasoning[]]
  readsImages: boolean
  /** US dollars for a million tokens. */
  price: { input: number; output: number; note?: string }
  contextTokens: number
  plan: string
  /** Seconds for a short receipt, measured once or twice on 2026-12-25. */
  speed?: string
}

/**
 * Who can answer, and with what. A new model is one entry here. A new provider
 * is one entry here and one in `index.ts`. Only models that can run without
 * their provider keeping or training on what is sent: `index.ts` insists on it.
 */
export const AI_PROVIDERS = {
  commandcode: {
    name: "CommandCode",
    models: [
      {
        id: "deepseek/deepseek-v4.1-flash",
        name: "DeepSeek V4.1 Flash",
        reasoning: ["off", "low", "high", "max"],
        readsImages: true,
        price: {
          input: 0.15,
          output: 0.6,
          note: "Dua kali ganda pada hari bekerja, 9 pagi hingga 12 tengah hari dan 2 hingga 6 petang",
        },
        contextTokens: 1_000_000,
        plan: "Go",
        speed: "Kira-kira 4 saat tanpa berfikir, 11 saat pada tahap Rendah",
      },
      {
        id: "gpt-6-luna",
        name: "GPT-6 Luna",
        reasoning: ["low", "medium", "high", "xhigh", "max"],
        readsImages: true,
        price: { input: 0.1, output: 0.5 },
        contextTokens: 1_050_000,
        plan: "Go",
        speed: "Kira-kira 5 saat pada tahap Rendah",
      },
      {
        id: "z-ai/glm-5.3-flash",
        name: "GLM-5.3 Flash",
        reasoning: ["low", "high", "max"],
        readsImages: true,
        price: { input: 0.15, output: 0.5 },
        contextTokens: 1_048_576,
        plan: "Go",
        speed: "Kira-kira 8 saat pada tahap Rendah",
      },
      {
        id: "Qwen/Qwen3.8-Flash",
        name: "Qwen 3.8 Flash",
        reasoning: ["low", "medium", "xhigh"],
        readsImages: true,
        price: { input: 0.16, output: 0.47 },
        contextTokens: 1_000_000,
        plan: "Go",
        speed:
          "Kira-kira 7 saat pada tahap Rendah, tetapi pernah melebihi 45 saat",
      },
      {
        id: "google/gemini-3.5-flash-lite",
        name: "Gemini 3.5 Flash Lite",
        reasoning: ["low", "medium", "high"],
        readsImages: true,
        price: { input: 0.3, output: 2.5 },
        contextTokens: 1_000_000,
        plan: "Pro",
      },
    ],
  },
} as const satisfies Record<
  string,
  { name: string; models: readonly AiModelFacts[] }
>

export type AiProvider = keyof typeof AI_PROVIDERS

/** What AI is used for. Each has a setting of its own. */
export const AI_USES = {
  receipt: {
    title: "Baca resit",
    description: "Mengisi borang resit daripada gambar.",
    needsImages: true,
  },
} as const

export type AiUse = keyof typeof AI_USES

export type AiChoice = {
  provider: AiProvider
  model: string
  reasoning: AiReasoning
}
export type AiSetting = AiChoice & { isActive: boolean }

/** Copying what is printed needs no thinking, which takes twice as long. */
export const DEFAULT_CHOICE: AiChoice = {
  provider: "commandcode",
  model: "deepseek/deepseek-v4.1-flash",
  reasoning: "off",
}

export const isAiUse = (value: unknown): value is AiUse =>
  typeof value === "string" && Object.hasOwn(AI_USES, value)

export function modelsFor(use: AiUse, provider: AiProvider) {
  const models: readonly AiModelFacts[] = AI_PROVIDERS[provider].models
  return models.filter(
    ({ readsImages }) => readsImages || !AI_USES[use].needsImages
  )
}

/** Undefined unless it is a model on the list, at a level that model takes. */
export function asChoice(use: AiUse, raw: unknown): AiChoice | undefined {
  const { provider, model, reasoning } = (raw ?? {}) as Partial<AiChoice>
  if (!provider || !Object.hasOwn(AI_PROVIDERS, provider)) {
    return undefined
  }
  const facts = modelsFor(use, provider).find(({ id }) => id === model)
  return facts && reasoning && facts.reasoning.includes(reasoning)
    ? { provider, model: facts.id, reasoning }
    : undefined
}

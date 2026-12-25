import "server-only"

import { getCloudflareContext } from "@opennextjs/cloudflare"

import { getDatabase } from "../database"
import type { AiModel } from "./ai-model"
import { AiSettings } from "./ai-settings"
import {
  AI_PROVIDERS,
  type AiChoice,
  type AiProvider,
  type AiUse,
} from "./models"
import { OpenAiCompatibleModel } from "./openai-compatible"

type Keys = Pick<CloudflareEnv, "COMMANDCODE_API_KEY">

/** Undefined without a key. What each one offers is in `models.ts`. */
const PROVIDERS: Record<
  AiProvider,
  (keys: Keys, choice: AiChoice) => AiModel | undefined
> = {
  // https://commandcode.ai/docs/provider
  commandcode: ({ COMMANDCODE_API_KEY: apiKey }, { model, reasoning }) =>
    apiKey
      ? new OpenAiCompatibleModel({
          model,
          reasoning,
          apiKey,
          baseUrl: "https://api.commandcode.ai/provider/v1",
          sessionHeader: "CommandCode-Session-Id",
          noStorageHeaders: { "x-cmd-zdr": "1" },
        })
      : undefined,
}

export function createAiModel(choice: AiChoice) {
  // In production, only what is set on Cloudflare counts, as with APP_URL.
  const keys: Keys =
    process.env.NODE_ENV === "production"
      ? getCloudflareContext().env
      : { COMMANDCODE_API_KEY: process.env.COMMANDCODE_API_KEY }
  return PROVIDERS[choice.provider](keys, choice)
}

export const getAiSettings = () => new AiSettings(getDatabase())

/** Undefined when it is switched off, or its provider has no key. */
export async function getAiModel(use: AiUse) {
  const { isActive, ...choice } = await getAiSettings().get(use)
  return isActive ? createAiModel(choice) : undefined
}

/** Who a person's data goes to for this use, to tell them first. As above. */
export async function getAiProviderName(use: AiUse) {
  const { isActive, ...choice } = await getAiSettings().get(use)
  return isActive && createAiModel(choice)
    ? AI_PROVIDERS[choice.provider].name
    : undefined
}

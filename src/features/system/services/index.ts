import "server-only"

import type { AuthUser } from "@/features/auth/types/auth"
import { createAiModel, getAiSettings } from "@/infrastructure/ai"
import {
  AI_PROVIDERS,
  DEFAULT_CHOICE,
  type AiProvider,
} from "@/infrastructure/ai/models"
import { getDatabase } from "@/infrastructure/database"
import { RateLimiter } from "@/infrastructure/database/rate-limiter"

import { D1CatalogRepository } from "../repositories/d1-catalog-repository"
import { D1PostcodeRepository } from "../repositories/d1-postcode-repository"
import { checkAiModels } from "./ai-health"
import { AiSettingService } from "./ai-setting-service"
import { CatalogService } from "./catalog-service"
import { PostcodeService } from "./postcode-service"

/** The only file in this feature that names concrete classes. */
export const getCatalogService = () =>
  new CatalogService(new D1CatalogRepository(getDatabase()))

export const getPostcodeService = () =>
  new PostcodeService(new D1PostcodeRepository(getDatabase()))

export const getAiSettingService = () => new AiSettingService(getAiSettings())

/** Those with a key. */
export const getReadyAiProviders = () =>
  (Object.keys(AI_PROVIDERS) as AiProvider[]).filter((provider) =>
    createAiModel({ ...DEFAULT_CHOICE, provider })
  )

export const checkAiHealth = (user: AuthUser, use: unknown, choice?: unknown) =>
  checkAiModels(
    user,
    {
      createModel: createAiModel,
      limiter: new RateLimiter(getDatabase()),
    },
    use,
    choice
  )

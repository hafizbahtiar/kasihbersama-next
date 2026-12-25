import "server-only"

import { after } from "next/server"

import type { AuthUser } from "@/features/auth/types/auth"
import { getReceiptPhotos } from "@/features/tasks/services"
import { createAiModel, getAiSettings } from "@/infrastructure/ai"
import {
  AI_PROVIDERS,
  DEFAULT_CHOICE,
  type AiProvider,
} from "@/infrastructure/ai/models"
import { getDatabase } from "@/infrastructure/database"
import { RateLimiter } from "@/infrastructure/database/rate-limiter"
import { getAppUrl } from "@/infrastructure/app-url"
import { getMailer } from "@/infrastructure/mail"
import { logError } from "@/shared/lib/log-error"

import { D1AccountRepository } from "../repositories/d1-account-repository"
import { D1CatalogRepository } from "../repositories/d1-catalog-repository"
import { D1DeletedCircleRepository } from "../repositories/d1-deleted-circle-repository"
import { D1PostcodeRepository } from "../repositories/d1-postcode-repository"
import { AccountService } from "./account-service"
import { checkAiModels } from "./ai-health"
import { AiSettingService } from "./ai-setting-service"
import { CatalogService } from "./catalog-service"
import { DeletedCircleService } from "./deleted-circle-service"
import { PostcodeService } from "./postcode-service"

/** The only file in this feature that names concrete classes. */
export const getCatalogService = () =>
  new CatalogService(new D1CatalogRepository(getDatabase()))

export const getPostcodeService = () =>
  new PostcodeService(new D1PostcodeRepository(getDatabase()))

export const getAccountService = () =>
  new AccountService({
    repository: new D1AccountRepository(getDatabase()),
    limiter: new RateLimiter(getDatabase()),
    getMailer,
    appUrl: getAppUrl(),
    defer: (work) =>
      after(() => work().catch((cause) => logError("Account email:", cause))),
  })

export const getDeletedCircleService = () =>
  new DeletedCircleService({
    repository: new D1DeletedCircleRepository(getDatabase()),
    photos: getReceiptPhotos(),
    limiter: new RateLimiter(getDatabase()),
  })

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

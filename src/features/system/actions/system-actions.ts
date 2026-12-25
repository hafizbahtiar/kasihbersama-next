"use server"

import { requireUser } from "@/features/auth/services/session"
import { toActionResult } from "@/shared/lib/action-result"

import {
  checkAiHealth,
  getAiSettingService,
  getCatalogService,
  getPostcodeService,
} from "../services"
import type { CatalogLevel, PostcodeInput } from "../types/system"

// `requireUser` stays outside `toActionResult`, which would swallow the redirect.

export async function listVehicleChoicesAction() {
  await requireUser("/vehicles")
  return toActionResult(() => getCatalogService().listChoices())
}

export async function findPlacesAction(postcode: string) {
  await requireUser("/profile")
  return toActionResult(() => getPostcodeService().findPlaces(postcode))
}

export async function addCatalogAction(
  level: CatalogLevel,
  parent: string,
  name: string
) {
  const user = await requireUser("/system/vehicles")
  return toActionResult(() =>
    getCatalogService().add(user, level, parent, name)
  )
}

export async function renameCatalogAction(
  level: CatalogLevel,
  id: string,
  name: string
) {
  const user = await requireUser("/system/vehicles")
  return toActionResult(() => getCatalogService().rename(user, level, id, name))
}

export async function setCatalogActiveAction(
  level: CatalogLevel,
  id: string,
  isActive: boolean
) {
  const user = await requireUser("/system/vehicles")
  return toActionResult(() =>
    getCatalogService().setActive(user, level, id, isActive)
  )
}

export async function addPostcodeAction(place: PostcodeInput) {
  const user = await requireUser("/system/postcodes")
  return toActionResult(() => getPostcodeService().add(user, place))
}

export async function editPostcodeAction(id: string, place: PostcodeInput) {
  const user = await requireUser("/system/postcodes")
  return toActionResult(() => getPostcodeService().edit(user, id, place))
}

export async function setPostcodeActiveAction(id: string, isActive: boolean) {
  const user = await requireUser("/system/postcodes")
  return toActionResult(() =>
    getPostcodeService().setActive(user, id, isActive)
  )
}

export async function saveAiSettingAction(use: string, setting: unknown) {
  const user = await requireUser("/system/ai")
  return toActionResult(() => getAiSettingService().save(user, use, setting))
}

/** Every model offered for `use`, or only `choice`. */
export async function checkAiHealthAction(use: string, choice?: unknown) {
  const user = await requireUser("/system/ai")
  return toActionResult(() => checkAiHealth(user, use, choice))
}

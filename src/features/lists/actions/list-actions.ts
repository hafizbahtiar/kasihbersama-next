"use server"

import { requireUser } from "@/features/auth/services/session"
import type { AuthUser } from "@/features/auth/types/auth"
import { toActionResult } from "@/shared/lib/action-result"

import { getListService } from "../services"
import type { ListService } from "../services/list-service"
import type { ItemInput, ListInput, NewItem } from "../types/list"

// `circleId` is null for the person's own lists.

async function run<T>(
  work: (lists: ListService, user: AuthUser) => Promise<T>
) {
  // Outside `toActionResult`, which would swallow the redirect to login.
  const user = await requireUser("/home")
  return toActionResult(() => work(getListService(), user))
}

/** Answers with its id. */
export async function createListAction(
  circleId: string | null,
  input: ListInput
) {
  return run((lists, user) => lists.create(user, circleId, input))
}

export async function renameListAction(
  circleId: string | null,
  listId: string,
  input: Pick<ListInput, "title">
) {
  return run((lists, user) => lists.rename(user, circleId, listId, input))
}

export async function removeListAction(
  circleId: string | null,
  listId: string
) {
  return run((lists, user) => lists.remove(user, circleId, listId))
}

export async function addItemsAction(
  circleId: string | null,
  listId: string,
  items: NewItem[]
) {
  return run((lists, user) => lists.addItems(user, circleId, listId, items))
}

export async function editItemAction(
  circleId: string | null,
  itemId: string,
  input: ItemInput
) {
  return run((lists, user) => lists.editItem(user, circleId, itemId, input))
}

export async function setItemDoneAction(
  circleId: string | null,
  itemId: string,
  isDone: boolean
) {
  return run((lists, user) => lists.setItemDone(user, circleId, itemId, isDone))
}

export async function removeItemAction(
  circleId: string | null,
  itemId: string
) {
  return run((lists, user) => lists.removeItem(user, circleId, itemId))
}

export async function removeDoneItemsAction(
  circleId: string | null,
  listId: string
) {
  return run((lists, user) => lists.removeDoneItems(user, circleId, listId))
}

export async function resetItemsAction(
  circleId: string | null,
  listId: string
) {
  return run((lists, user) => lists.resetItems(user, circleId, listId))
}

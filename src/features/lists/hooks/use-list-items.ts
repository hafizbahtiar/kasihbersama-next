"use client"

import { startTransition, useEffect, useOptimistic, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import type { AuthUser } from "@/features/auth/types/auth"
import { unwrap } from "@/shared/lib/action-result"
import { messageForError } from "@/shared/lib/app-error"

import {
  addItemsAction,
  editItemAction,
  setItemDoneAction,
} from "../actions/list-actions"
import { isSameName, readItems, type TypedItem } from "../lib/items"
import type { FamilyList, ItemInput, ListItem } from "../types/list"

/** One message at a time, above the total: ticking five must not hide either. */
const TOAST = { id: "list", className: "mb-28" }

/** Shows each change before the server answers: a shop has a poor signal. */
export function useListItems({
  circleId,
  list,
  user,
}: {
  circleId: string | null
  list: FamilyList
  user: Pick<AuthUser, "displayName" | "avatarId">
}) {
  const router = useRouter()
  const [isSaving, startSaving] = useTransition()
  const [items, show] = useOptimistic(
    list.items,
    (before: ListItem[], changed: ListItem[]) => [
      ...before.map((item) => changed.find(({ id }) => id === item.id) ?? item),
      ...changed.filter(({ id }) => !before.some((item) => item.id === id)),
    ]
  )
  const open = items.filter(({ doneAt }) => !doneAt)
  const done = items.filter(({ doneAt }) => doneAt)

  // Closing the page would lose what still waits for a connection.
  useEffect(() => {
    if (!isSaving) {
      return
    }
    const ask = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", ask)
    return () => window.removeEventListener("beforeunload", ask)
  }, [isSaving])

  /** Answers false when it was refused. */
  const change = (shown: ListItem[], save: () => Promise<unknown>) =>
    new Promise<boolean>((resolve) =>
      startSaving(async () => {
        show(shown)
        try {
          await save()
          resolve(true)
        } catch (cause) {
          toast.error(messageForError(cause))
          resolve(false)
        }
        // Still part of this transition, so `shown` stays until it is loaded.
        startTransition(() => router.refresh())
      })
    )

  const save = (item: ListItem, isDone: boolean) =>
    change(
      [
        {
          ...item,
          doneAt: isDone ? new Date() : null,
          doneBy:
            isDone && circleId
              ? { name: user.displayName, avatarId: user.avatarId }
              : null,
        },
      ],
      () => unwrap(setItemDoneAction(circleId, item.id, isDone))
    )

  const edit = (item: ListItem, input: ItemInput) =>
    change([{ ...item, ...input }], () =>
      unwrap(editItemAction(circleId, item.id, input))
    )

  function tick(item: ListItem, isDone: boolean) {
    toast(
      isDone ? `${item.name} sudah.` : `${item.name} kembali dalam senarai.`,
      {
        ...TOAST,
        action: isDone
          ? { label: "Batal", onClick: () => void save(item, false) }
          : undefined,
      }
    )
    return save(item, isDone)
  }

  function insert(typed: TypedItem[]) {
    const added = typed.map(({ name, amount }) => ({
      id: crypto.randomUUID(),
      name,
      ...(amount ?? { quantity: 1, unit: null }),
      priceSen: null,
    }))
    return change(
      added.map((item) => ({ ...item, doneAt: null, doneBy: null })),
      () => unwrap(addItemsAction(circleId, list.id, added))
    )
  }

  /** One ticked before is needed again, and one still there is not doubled. */
  async function add(text: string) {
    const typed = readItems(text, list.type === "shopping")
    const typedFor = (item: ListItem) =>
      typed.find(({ name }) => isSameName(item.name, name))
    const known = open.filter(typedFor)
    const again = done.filter(
      (item) =>
        typedFor(item) && !known.some((one) => isSameName(one.name, item.name))
    )
    const fresh = typed.filter(
      ({ name }, at) =>
        !items.some((item) => isSameName(item.name, name)) &&
        typed.findIndex((one) => isSameName(one.name, name)) === at
    )

    const saving = again.map(async (item) => {
      const amount = typedFor(item)?.amount
      if (!amount) {
        return tick(item, false)
      }
      const { name, priceSen } = item
      const changed = { name, priceSen, ...amount }
      const results = await Promise.all([
        tick({ ...item, ...changed }, false),
        edit({ ...item, doneAt: null, doneBy: null }, changed),
      ])
      return results.every(Boolean)
    })
    if (fresh.length) {
      saving.push(insert(fresh))
    }
    if (known.length) {
      toast(
        `${known.map((item) => item.name).join(", ")} sudah ada dalam senarai.`,
        {
          ...TOAST,
          action: {
            label: "Tambah juga",
            onClick: () =>
              void insert(
                typed.filter(({ name }) =>
                  known.some((item) => isSameName(item.name, name))
                )
              ),
          },
        }
      )
    }
    return (await Promise.all(saving)).every(Boolean)
  }

  return { open, done, tick, add, edit }
}

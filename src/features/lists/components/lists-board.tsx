"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ListChecksIcon, PlusIcon } from "lucide-react"

import type { AuthUser } from "@/features/auth/types/auth"
import { canDoTasks } from "@/features/circles/lib/permissions"
import type { Circle } from "@/features/circles/types/circle"
import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { useFormGuards } from "@/shared/components/providers/form-guard-provider"
import { Button } from "@/shared/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/components/ui/empty"
import { cn } from "@/shared/lib/utils"

import { byLastChange, isFinished } from "../lib/items"
import type { FamilyList, ListPlace } from "../types/list"
import { ListCard } from "./list-card"
import { CreateList } from "./list-dialogs"
import { OpenList } from "./open-list"

type Placed = { circle: Circle | null; list: FamilyList }

/**
 * The lists beside the open one. A narrow page shows one or the other. Which one
 * is open is in the address, so a reload or a link opens the same.
 */
export function ListsBoard({
  places,
  user,
}: {
  /** One circle, or the person's own with those of every circle. */
  places: ListPlace[]
  user: AuthUser
}) {
  const router = useRouter()
  const pathname = usePathname()
  const wanted = useSearchParams().get("list")
  const { leavePage } = useFormGuards()
  const [isCreating, setIsCreating] = useState(false)

  const all: Placed[] = places
    .flatMap(({ circle, lists }) => lists.map((list) => ({ circle, list })))
    .toSorted((a, b) => byLastChange(a.list, b.list))
  const active = all.filter(({ list }) => !isFinished(list))
  const finished = all.filter(({ list }) => isFinished(list))
  const chosen = all.find(({ list }) => list.id === wanted)
  const first = active[0] ?? finished[0]
  // The one shown without being chosen stays, though ticking moves it.
  const [shownId] = useState(first?.list.id)
  const opened = chosen ?? all.find(({ list }) => list.id === shownId) ?? first
  const showsPlace = places.length > 1
  const canAddTo = places
    .map(({ circle }) => circle)
    .filter((circle) => !circle || canDoTasks(circle.role))

  // Someone else may have ticked things meanwhile.
  useEffect(() => {
    const onReturn = () => {
      if (document.visibilityState === "visible") {
        router.refresh()
      }
    }
    document.addEventListener("visibilitychange", onReturn)
    return () => document.removeEventListener("visibilitychange", onReturn)
  }, [router])

  function open(listId?: string) {
    const params = new URLSearchParams(window.location.search)
    params.delete("list")
    if (listId) {
      params.set("list", listId)
    }
    window.history.pushState(null, "", `${pathname}?${params}`)
  }

  const addButton = canAddTo.length ? (
    <Button
      className="max-sm:w-full pointer-coarse:h-11"
      onPress={() => setIsCreating(true)}
    >
      <PlusIcon data-icon="inline-start" />
      Senarai baharu
    </Button>
  ) : null

  const cards = (some: Placed[]) => (
    <ul className="space-y-2">
      {some.map(({ circle, list }) => (
        <li key={list.id}>
          <ListCard
            list={list}
            place={showsPlace ? (circle?.name ?? "Saya sahaja") : null}
            isOpened={list === opened.list}
            onOpen={() => leavePage(() => open(list.id))}
          />
        </li>
      ))}
    </ul>
  )

  return (
    <div className="@container" data-list-open={chosen ? "" : undefined}>
      {opened ? (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 @2xl:grid-cols-[18rem_minmax(0,1fr)]">
          <div className={cn("space-y-3", chosen && "hidden @2xl:block")}>
            {addButton}
            {active.length ? cards(active) : null}
            {finished.length ? (
              <div className="space-y-2">
                <h2 className="pt-3 text-sm font-medium text-muted-foreground">
                  Selesai
                </h2>
                {cards(finished)}
              </div>
            ) : null}
          </div>
          <div className={cn(!chosen && "hidden @2xl:block")}>
            <OpenList
              key={opened.list.id}
              circle={opened.circle}
              list={opened.list}
              user={user}
              showsPlace={showsPlace}
              onBack={() => leavePage(() => open())}
              onRemoved={() => open()}
            />
          </div>
        </div>
      ) : (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ListChecksIcon />
            </EmptyMedia>
            <EmptyTitle>Belum ada senarai</EmptyTitle>
            <EmptyDescription>
              Untuk perkara kecil yang ditanda satu demi satu, seperti barang
              dapur. Kerja yang ada tarikh atau orang ialah tugasan.
            </EmptyDescription>
          </EmptyHeader>
          {addButton ? <EmptyContent>{addButton}</EmptyContent> : null}
        </Empty>
      )}
      <DialogPresence>
        {isCreating ? (
          <CreateList
            places={canAddTo}
            onClose={() => setIsCreating(false)}
            onCreated={(listId) => {
              setIsCreating(false)
              open(listId)
              router.refresh()
            }}
          />
        ) : null}
      </DialogPresence>
    </div>
  )
}

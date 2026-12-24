"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowLeftIcon,
  EllipsisIcon,
  EraserIcon,
  PencilIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react"

import type { AuthUser } from "@/features/auth/types/auth"
import { canDoTasks } from "@/features/circles/lib/permissions"
import type { Circle } from "@/features/circles/types/circle"
import { ConfirmDialog } from "@/shared/components/dialog/confirm-dialog"
import { DialogPresence } from "@/shared/components/dialog/dialog-presence"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent } from "@/shared/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu"
import { Progress, ProgressLabel } from "@/shared/components/ui/progress"
import { useQuickAction } from "@/shared/hooks/use-quick-action"
import { unwrap } from "@/shared/lib/action-result"

import {
  removeDoneItemsAction,
  removeItemAction,
  removeListAction,
  resetItemsAction,
} from "../actions/list-actions"
import { useListItems } from "../hooks/use-list-items"
import { canRemoveList } from "../lib/permissions"
import type { FamilyList, ListItem } from "../types/list"
import { AddItemForm } from "./add-item-form"
import { boxId, ItemRow } from "./item-row"
import { EditItem } from "./edit-item"
import { RenameList } from "./list-dialogs"
import { ListTotal } from "./list-total"

type Dialog =
  | { kind: "rename" | "remove" | "clear" }
  | { kind: "edit" | "removeItem"; item: ListItem }

export function OpenList({
  circle,
  list,
  user,
  showsPlace,
  onBack,
  onRemoved,
}: {
  /** Null for the person's own. */
  circle: Circle | null
  list: FamilyList
  user: AuthUser
  showsPlace: boolean
  /** To the other lists, where only one of both fits. */
  onBack: () => void
  onRemoved: () => void
}) {
  const router = useRouter()
  const { run, isBusy } = useQuickAction()
  const [dialog, setDialog] = useState<Dialog>()
  const headingId = `list-${list.id}`
  const circleId = circle?.id ?? null
  const { open, done, tick, add, edit } = useListItems({ circleId, list, user })
  const canChange = !circle || canDoTasks(circle.role)
  const isShopping = list.type === "shopping"
  const count = open.length + done.length
  const close = () => setDialog(undefined)

  /** The row moves away, so the keyboard goes to the one beside it. */
  function focusBeside(item: ListItem) {
    const rows = item.doneAt ? done : open
    const at = rows.indexOf(item)
    const next = rows[at + 1] ?? rows[at - 1]
    document
      .getElementById(next ? boxId(next) : headingId)
      ?.focus({ preventScroll: true })
  }

  const rows = (some: ListItem[]) => (
    <ul className="divide-y">
      {some.map((item) => (
        <ItemRow
          key={item.id}
          item={item}
          hasPrice={isShopping}
          canChange={canChange}
          onTick={(isDone) => {
            focusBeside(item)
            void tick(item, isDone)
          }}
          onEdit={() => setDialog({ kind: "edit", item })}
        />
      ))}
    </ul>
  )

  return (
    // Hidden overflow would keep the form below from staying in view.
    // On a phone it is the page itself, so no frame around it.
    <Card className="@container/list overflow-visible max-sm:rounded-none max-sm:bg-background max-sm:py-0 max-sm:ring-0 max-sm:[--card-spacing:0px]">
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Semua senarai"
            className="-ml-2 @2xl:hidden pointer-coarse:size-11"
            onPress={onBack}
          >
            <ArrowLeftIcon />
          </Button>
          <div className="min-w-0 flex-1">
            <h2
              id={headingId}
              tabIndex={-1}
              className="font-heading text-xl font-semibold tracking-tight wrap-anywhere outline-none"
            >
              {list.title}
            </h2>
            {showsPlace ? (
              <p className="truncate text-muted-foreground">
                {circle?.name ?? "Saya sahaja"}
              </p>
            ) : null}
          </div>
          {canChange ? (
            <DropdownMenuTrigger>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Tindakan senarai: ${list.title}`}
                isDisabled={isBusy}
                className="pointer-coarse:size-11"
              >
                <EllipsisIcon />
              </Button>
              <DropdownMenu placement="bottom end" className="min-w-44">
                <DropdownMenuItem
                  onAction={() => setDialog({ kind: "rename" })}
                >
                  <PencilIcon />
                  Tukar nama
                </DropdownMenuItem>
                {!circle || canRemoveList(circle.role, user.id, list) ? (
                  <DropdownMenuItem
                    variant="destructive"
                    onAction={() => setDialog({ kind: "remove" })}
                  >
                    <Trash2Icon />
                    Padam senarai
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenu>
            </DropdownMenuTrigger>
          ) : null}
        </div>
        {count ? (
          <Progress
            value={(done.length / count) * 100}
            valueLabel={`${done.length} daripada ${count}`}
            className="gap-2"
          >
            <ProgressLabel className="font-normal text-muted-foreground">
              {done.length} daripada {count}{" "}
              {isShopping ? "dalam troli" : "sudah"}
            </ProgressLabel>
          </Progress>
        ) : null}
        {canChange ? (
          // Stays in view however long the list. Minus the page's own padding.
          <div className="sticky -top-4 z-10 -mx-(--card-spacing) bg-card px-(--card-spacing) py-2 max-sm:-mx-4 max-sm:bg-background max-sm:px-4 md:-top-6">
            <AddItemForm hasAmounts={isShopping} onAdd={add} />
          </div>
        ) : (
          <p className="text-muted-foreground">
            Anda pemerhati circle ini, jadi anda boleh melihat sahaja.
          </p>
        )}
        {open.length ? (
          rows(open)
        ) : (
          <p className="py-6 text-center text-muted-foreground">
            {done.length
              ? "Semua sudah."
              : canChange
                ? "Masih kosong. Taip yang pertama di atas."
                : "Senarai ini masih kosong."}
          </p>
        )}
        {done.length ? (
          <div className="space-y-2">
            <h3 className="pt-4 text-sm font-medium text-muted-foreground">
              {isShopping ? "Dalam troli" : "Sudah"} ({done.length})
            </h3>
            {rows(done)}
            {canChange ? (
              <div className="flex flex-wrap gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="pointer-coarse:h-11"
                  isDisabled={isBusy}
                  onPress={() =>
                    void run(
                      () => unwrap(resetItemsAction(circleId, list.id)),
                      "Senarai sedia digunakan semula."
                    )
                  }
                >
                  <RotateCcwIcon data-icon="inline-start" />
                  Guna semula
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="pointer-coarse:h-11"
                  isDisabled={isBusy}
                  onPress={() => setDialog({ kind: "clear" })}
                >
                  <EraserIcon data-icon="inline-start" />
                  Buang yang sudah
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
        {isShopping && count ? (
          <div className="sticky -bottom-4 z-10 -mx-(--card-spacing) -mb-(--card-spacing) rounded-b-xl border-t bg-card px-(--card-spacing) py-3 max-sm:-mx-4 max-sm:rounded-none max-sm:bg-background max-sm:px-4 md:-bottom-6">
            <ListTotal open={open} done={done} />
          </div>
        ) : null}
      </CardContent>
      <DialogPresence>
        {dialog?.kind === "rename" ? (
          <RenameList
            circleId={circleId}
            list={list}
            onClose={close}
            onSaved={() => {
              close()
              router.refresh()
            }}
          />
        ) : null}
      </DialogPresence>
      <DialogPresence>
        {dialog?.kind === "edit" ? (
          <EditItem
            item={dialog.item}
            hasPrice={isShopping}
            onClose={close}
            onSave={(input) => {
              close()
              void edit(dialog.item, input)
            }}
            onRemove={() =>
              setDialog({ kind: "removeItem", item: dialog.item })
            }
          />
        ) : null}
      </DialogPresence>
      <ConfirmDialog
        isOpen={dialog?.kind === "removeItem"}
        onOpenChange={close}
        title={`Buang ${dialog?.kind === "removeItem" ? dialog.item.name : ""}?`}
        description="Ia hilang daripada senarai ini."
        confirmLabel="Buang"
        variant="destructive"
        onConfirm={() => {
          if (dialog?.kind === "removeItem") {
            void run(
              () => unwrap(removeItemAction(circleId, dialog.item.id)),
              `${dialog.item.name} dibuang.`
            )
          }
        }}
      />
      <ConfirmDialog
        isOpen={dialog?.kind === "clear"}
        onOpenChange={close}
        title="Buang semua yang sudah?"
        description="Yang belum ditanda kekal. Untuk menggunakan barang yang sama lagi, pilih Guna semula."
        confirmLabel="Buang"
        variant="destructive"
        onConfirm={() =>
          void run(
            () => unwrap(removeDoneItemsAction(circleId, list.id)),
            "Yang sudah dibuang."
          )
        }
      />
      <ConfirmDialog
        isOpen={dialog?.kind === "remove"}
        onOpenChange={close}
        title={`Padam ${list.title}?`}
        description="Senarai dan semua isinya dipadam terus."
        confirmLabel="Padam"
        variant="destructive"
        onConfirm={() =>
          void run(async () => {
            await unwrap(removeListAction(circleId, list.id))
            onRemoved()
          }, `${list.title} dipadam.`)
        }
      />
    </Card>
  )
}

"use client"

import { createContext, useContext, type ComponentProps } from "react"
import { EllipsisIcon, type LucideIcon } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import { ButtonGroup } from "@/shared/components/ui/button-group"
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu"
import { Tooltip, TooltipTrigger } from "@/shared/components/ui/tooltip"
import { cn } from "@/shared/lib/utils"

/** Closes the details of a row. Set only inside them. */
export const CloseDetailsContext = createContext<(() => void) | undefined>(
  undefined
)

/** A button with words, for the one action a cell invites to, such as "Saya buat". */
export function TableActionButton({
  onPress,
  ...props
}: ComponentProps<typeof Button>) {
  const closeDetails = useContext(CloseDetailsContext)
  return (
    <Button
      variant="outline"
      size="sm"
      onPress={(event) => {
        closeDetails?.()
        onPress?.(event)
      }}
      {...props}
    />
  )
}

export type TableAction = {
  label: string
  icon: LucideIcon
  onPress: () => void
  /**
   * `danger` untuk tindakan yang membuang sesuatu. Warna ialah amaran, bukan
   * pengesahan - setiap satu masih membuka `ConfirmDialog`.
   */
  tone?: "danger"
  isDisabled?: boolean
}

/** More than these go into a menu. */
const SHOWN = 3

/**
 * What can be done to one row, the most used first: icons in the table, and
 * words in the row's details.
 */
export function TableActions({
  about,
  actions,
}: {
  /** The row's name, for screen readers: "Sunting: Bayar bil". */
  about: string
  /** An action this person may not do can be left as `false`. */
  actions: (TableAction | false)[]
}) {
  const closeDetails = useContext(CloseDetailsContext)
  const allowed = actions.filter((action) => action !== false)

  if (closeDetails) {
    return allowed.map(({ label, icon: Icon, onPress, tone, isDisabled }) => (
      <Button
        key={label}
        variant={tone === "danger" ? "destructive" : "outline"}
        isDisabled={isDisabled}
        onPress={() => {
          closeDetails()
          onPress()
        }}
      >
        <Icon data-icon="inline-start" />
        {label}
      </Button>
    ))
  }

  const more = allowed.slice(SHOWN)
  return (
    <ButtonGroup className="ml-auto justify-end">
      {allowed
        .slice(0, SHOWN)
        .map(({ label, icon: Icon, onPress, tone, isDisabled }) => (
          <TooltipTrigger key={label} delay={300}>
            <Button
              variant="outline"
              size="icon"
              aria-label={`${label}: ${about}`}
              isDisabled={isDisabled}
              onPress={onPress}
              className={cn(
                tone === "danger" &&
                  "text-destructive hover:bg-destructive/10 hover:text-destructive focus-visible:ring-destructive/40 active:bg-destructive/15"
              )}
            >
              <Icon />
            </Button>
            <Tooltip>{label}</Tooltip>
          </TooltipTrigger>
        ))}
      {more.length ? (
        <DropdownMenuTrigger>
          <Button
            variant="outline"
            size="icon"
            aria-label={`Tindakan lain: ${about}`}
          >
            <EllipsisIcon />
          </Button>
          <DropdownMenu placement="bottom end" className="min-w-44">
            {more.map(({ label, icon: Icon, onPress, tone, isDisabled }) => (
              <DropdownMenuItem
                key={label}
                variant={tone === "danger" ? "destructive" : "default"}
                isDisabled={isDisabled}
                onAction={onPress}
              >
                <Icon />
                {label}
              </DropdownMenuItem>
            ))}
          </DropdownMenu>
        </DropdownMenuTrigger>
      ) : null}
    </ButtonGroup>
  )
}

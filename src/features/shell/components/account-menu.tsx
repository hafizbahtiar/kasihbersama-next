"use client"

import type { ComponentProps } from "react"
import {
  CircleUserRoundIcon,
  LogOutIcon,
  MoonIcon,
  ShieldCheckIcon,
  SunIcon,
} from "lucide-react"

import { useLogout } from "@/features/auth/hooks/use-logout"
import { useTheme } from "@/shared/components/providers/theme-provider"
import { Avatar, AvatarFallback } from "@/shared/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/shared/components/ui/dropdown-menu"

import type { ShellUser } from "../types/shell"

export function UserAvatar({ user }: { user: ShellUser }) {
  const words = user.displayName.split(/\s+/)
  const initials = [words[0], ...words.slice(1).slice(-1)]
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase()

  return (
    <Avatar>
      <AvatarFallback>{initials}</AvatarFallback>
    </Avatar>
  )
}

/** The same menu in the header and the sidebar. Goes in a DropdownMenuTrigger. */
export function AccountMenu({
  user,
  placement,
}: {
  user: ShellUser
  placement: ComponentProps<typeof DropdownMenu>["placement"]
}) {
  const { resolvedTheme, setTheme } = useTheme()
  const { logout } = useLogout()
  const isDark = resolvedTheme === "dark"

  return (
    <DropdownMenu placement={placement} className="min-w-56">
      <DropdownMenuLabel className="py-1.5">
        <span className="block truncate text-sm font-medium text-foreground">
          {user.displayName}
        </span>
        <span className="block truncate text-xs font-normal">{user.email}</span>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem href="/profile">
        <CircleUserRoundIcon />
        Profil saya
      </DropdownMenuItem>
      <DropdownMenuItem href="/security">
        <ShieldCheckIcon />
        Keselamatan
      </DropdownMenuItem>
      <DropdownMenuItem onAction={() => setTheme(isDark ? "light" : "dark")}>
        {isDark ? <SunIcon /> : <MoonIcon />}
        {isDark ? "Mod terang" : "Mod gelap"}
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="destructive" onAction={() => void logout()}>
        <LogOutIcon />
        Log keluar
      </DropdownMenuItem>
    </DropdownMenu>
  )
}

"use client"

import { Button } from "@/shared/components/ui/button"

import { useLogout } from "../hooks/use-logout"

export function LogoutButton() {
  const { logout, isLoggingOut } = useLogout()

  return (
    <Button
      variant="destructive"
      isDisabled={isLoggingOut}
      onPress={() => void logout()}
    >
      Log keluar
    </Button>
  )
}

"use client"

import { FingerprintIcon } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import { FieldSeparator } from "@/shared/components/ui/field"

/** The email is not needed: the passkey knows whose it is. */
export function PasskeyLoginButton({
  isDisabled,
  onPress,
}: {
  isDisabled: boolean
  onPress: () => void
}) {
  return (
    <>
      <FieldSeparator>atau</FieldSeparator>
      <Button
        variant="outline"
        size="xl"
        isDisabled={isDisabled}
        onPress={onPress}
      >
        <FingerprintIcon data-icon="inline-start" />
        Log masuk dengan passkey
      </Button>
    </>
  )
}

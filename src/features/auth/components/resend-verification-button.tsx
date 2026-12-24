"use client"

import { toast } from "sonner"

import { Button } from "@/shared/components/ui/button"
import { useSubmit } from "@/shared/hooks/use-submit"
import { unwrap } from "@/shared/lib/action-result"

import { resendVerificationAction } from "../actions/auth-actions"
import { FormError } from "./form-error"

export function ResendVerificationButton({ email }: { email: string }) {
  const { submit, isSubmitting, error } = useSubmit()

  return (
    <>
      <FormError title="E-mel tidak dihantar" error={error} />
      <Button
        variant="outline"
        size="xl"
        className="w-full"
        isDisabled={isSubmitting}
        onPress={() =>
          void submit(async () => {
            await unwrap(resendVerificationAction(email))
            toast.success(
              "Pautan baharu akan sampai sebentar lagi. Jika tidak, cuba lagi selepas beberapa minit."
            )
          })
        }
      >
        {isSubmitting ? "Menghantar..." : "Hantar semula e-mel pengesahan"}
      </Button>
    </>
  )
}

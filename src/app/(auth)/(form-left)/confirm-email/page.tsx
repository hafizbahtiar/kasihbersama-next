import type { Metadata } from "next"

import { ConfirmEmailForm } from "@/features/auth/components/confirm-email-form"

export const metadata: Metadata = { title: "Sahkan e-mel baharu" }

export default function ConfirmEmailPage() {
  return <ConfirmEmailForm />
}

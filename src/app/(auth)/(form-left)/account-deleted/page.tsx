import type { Metadata } from "next"

import { AuthCard } from "@/features/auth/components/auth-card"
import { LinkButton } from "@/shared/components/ui/button"

export const metadata: Metadata = {
  title: "Akaun dipadam",
  robots: { index: false },
}

export default function AccountDeletedPage() {
  return (
    <AuthCard
      title="Akaun anda sudah dipadam"
      description="Semua rekod peribadi anda sudah dipadam. Terima kasih kerana menggunakan Kasih Bersama."
    >
      <LinkButton href="/" variant="outline" className="w-full">
        Ke laman utama
      </LinkButton>
    </AuthCard>
  )
}

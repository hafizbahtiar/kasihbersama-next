import type { Metadata } from "next"

import { AccountsTable } from "@/features/system/components/accounts-table"
import { SystemHeading } from "@/features/system/components/system-heading"
import { getAccountService } from "@/features/system/services"
import { openSystemPage } from "@/features/system/services/open-system-page"

export const metadata: Metadata = { title: "Pengguna" }

export default async function UsersPage() {
  const user = await openSystemPage("/system/users")

  return (
    <>
      <SystemHeading
        title="Pengguna"
        description="Gantung akaun yang disalahgunakan. Tiada isi circle atau rekod peribadi dipaparkan di sini."
      />
      <AccountsTable rows={await getAccountService().list(user)} />
    </>
  )
}

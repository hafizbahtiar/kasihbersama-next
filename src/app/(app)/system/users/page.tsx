import type { Metadata } from "next"
import { after } from "next/server"

import { getAccountService as getOwnAccountService } from "@/features/account/services"
import { AccountsTable } from "@/features/system/components/accounts-table"
import { SystemHeading } from "@/features/system/components/system-heading"
import { getAccountService } from "@/features/system/services"
import { openSystemPage } from "@/features/system/services/open-system-page"

export const metadata: Metadata = { title: "Pengguna" }

export default async function UsersPage() {
  const user = await openSystemPage("/system/users")
  // Nobody comes back for the pictures of an account that is gone.
  after(() => getOwnAccountService().eraseFiles())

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

import "server-only"

import { notFound } from "next/navigation"

import { requireUser } from "@/features/auth/services/session"

/** For every system page. To anyone else, it does not exist. */
export async function openSystemPage(path: string) {
  const user = await requireUser(path)
  if (!user.isSuperAdmin) {
    notFound()
  }
  return user
}

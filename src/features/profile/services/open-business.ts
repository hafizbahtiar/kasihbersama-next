import "server-only"

import { notFound } from "next/navigation"

import { requireUser } from "@/features/auth/services/session"

import { businessPath } from "../lib/business-pages"
import { getTaxProfileService } from "."

/** Every page of a business starts here: only its owner gets past it. */
export async function openBusiness(
  id: string,
  slug?: Parameters<typeof businessPath>[1]
) {
  const user = await requireUser(businessPath(id, slug))
  const profiles = await getTaxProfileService().listSummaries(user)
  const businesses = profiles.filter(({ idType }) => idType === "BRN")
  const business = businesses.find((each) => each.id === id)
  if (!business) {
    notFound()
  }
  return {
    user,
    business,
    /** All of theirs, to choose from. */
    names: businesses.map(({ id, name }) => ({ id, name })),
  }
}

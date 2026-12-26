"use server"

import { requireUser } from "@/features/auth/services/session"
import type { AuthUser } from "@/features/auth/types/auth"
import { toActionResult } from "@/shared/lib/action-result"

import { getSaleService } from "../services"
import type { SaleService } from "../services/sale-service"
import type { SaleInput } from "../types/sale"

async function run<T>(
  work: (sales: SaleService, user: AuthUser) => Promise<T>
) {
  // Outside `toActionResult`, which would swallow the redirect to login.
  const user = await requireUser("/spending")
  return toActionResult(() => work(getSaleService(), user))
}

export async function addSaleAction(
  businessId: string,
  input: SaleInput,
  newId: string
) {
  return run((sales, user) => sales.add(user, businessId, input, newId))
}

export async function editSaleAction(id: string, input: SaleInput) {
  return run((sales, user) => sales.edit(user, id, input))
}

export async function removeSaleAction(id: string) {
  return run((sales, user) => sales.remove(user, id))
}

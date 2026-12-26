"use server"

import { requireUser } from "@/features/auth/services/session"
import type { AuthUser } from "@/features/auth/types/auth"
import { toActionResult } from "@/shared/lib/action-result"

import { getCustomerService } from "../services"
import type { CustomerService } from "../services/customer-service"
import type { CustomerInput } from "../types/customer"

async function run<T>(
  work: (customers: CustomerService, user: AuthUser) => Promise<T>
) {
  // Outside `toActionResult`, which would swallow the redirect to login.
  const user = await requireUser("/home")
  return toActionResult(() => work(getCustomerService(), user))
}

export async function listPurchasesAction(id: string) {
  return run((customers, user) => customers.listPurchases(user, id))
}

export async function addCustomerAction(
  businessId: string,
  input: CustomerInput,
  newId: string
) {
  return run((customers, user) => customers.add(user, businessId, input, newId))
}

export async function editCustomerAction(id: string, input: CustomerInput) {
  return run((customers, user) => customers.edit(user, id, input))
}

export async function removeCustomerAction(id: string) {
  return run((customers, user) => customers.remove(user, id))
}

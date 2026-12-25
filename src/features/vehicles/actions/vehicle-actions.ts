"use server"

import { requireUser } from "@/features/auth/services/session"
import type { AuthUser } from "@/features/auth/types/auth"
import { toActionResult } from "@/shared/lib/action-result"

import { getVehicleService } from "../services"
import type { VehicleService } from "../services/vehicle-service"
import type {
  ShareLevel,
  VehicleForm,
  VehicleServiceForm,
} from "../types/vehicle"

async function run<T>(
  work: (vehicles: VehicleService, user: AuthUser) => Promise<T>
) {
  // Outside `toActionResult`, which would swallow the redirect to login.
  const user = await requireUser("/vehicles")
  return toActionResult(() => work(getVehicleService(), user))
}

export async function addVehicleAction(form: VehicleForm, newId: string) {
  return run((vehicles, user) => vehicles.add(user, form, newId))
}

export async function editVehicleAction(id: string, form: VehicleForm) {
  return run((vehicles, user) => vehicles.edit(user, id, form))
}

export async function removeVehicleAction(id: string) {
  return run((vehicles, user) => vehicles.remove(user, id))
}

export async function shareVehicleAction(
  id: string,
  circleId: string,
  level: ShareLevel | null
) {
  return run((vehicles, user) => vehicles.share(user, id, circleId, level))
}

export async function addServiceAction(
  id: string,
  form: VehicleServiceForm,
  newId: string
) {
  return run((vehicles, user) => vehicles.addService(user, id, form, newId))
}

export async function editServiceAction(
  id: string,
  serviceId: string,
  form: VehicleServiceForm
) {
  return run((vehicles, user) =>
    vehicles.editService(user, id, serviceId, form)
  )
}

export async function removeServiceAction(id: string, serviceId: string) {
  return run((vehicles, user) => vehicles.removeService(user, id, serviceId))
}

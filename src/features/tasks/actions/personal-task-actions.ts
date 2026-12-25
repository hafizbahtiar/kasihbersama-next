"use server"

import { requireUser } from "@/features/auth/services/session"
import type { AuthUser } from "@/features/auth/types/auth"
import { toActionResult } from "@/shared/lib/action-result"

import { getPersonalTaskService } from "../services"
import type { PersonalTaskService } from "../services/personal-task-service"
import type {
  PaymentInput,
  ReceiptInput,
  SeenPayment,
  TaskInput,
} from "../types/task"

async function run<T>(
  work: (tasks: PersonalTaskService, user: AuthUser) => Promise<T>
) {
  // Outside `toActionResult`, which would swallow the redirect to login.
  const user = await requireUser("/home")
  return toActionResult(() => work(getPersonalTaskService(), user))
}

export async function addPersonalTaskAction(input: TaskInput, newId: string) {
  return run((tasks, user) => tasks.add(user, input, newId))
}

export async function editPersonalTaskAction(
  taskId: string,
  input: TaskInput,
  seenDueOn: string | null
) {
  return run((tasks, user) => tasks.edit(user, taskId, input, seenDueOn))
}

/** Answers with the next date of one that repeats. */
export async function completePersonalTaskAction(
  taskId: string,
  seenDueOn: string | null,
  payment?: PaymentInput
) {
  return run((tasks, user) => tasks.complete(user, taskId, seenDueOn, payment))
}

export async function addPersonalReceiptAction(
  receipt: ReceiptInput,
  newId: string
) {
  return run((tasks, user) => tasks.addReceipt(user, receipt, newId))
}

export async function editPersonalPaymentAction(
  taskId: string,
  seen: SeenPayment,
  payment: ReceiptInput
) {
  return run((tasks, user) => tasks.editPayment(user, taskId, seen, payment))
}

export async function removePersonalPaymentAction(
  taskId: string,
  seen: SeenPayment
) {
  return run((tasks, user) => tasks.removePayment(user, taskId, seen))
}

export async function reopenPersonalTaskAction(taskId: string) {
  return run((tasks, user) => tasks.reopen(user, taskId))
}

export async function removePersonalTaskAction(taskId: string) {
  return run((tasks, user) => tasks.remove(user, taskId))
}

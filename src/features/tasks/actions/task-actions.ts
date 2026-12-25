"use server"

import { requireUser } from "@/features/auth/services/session"
import type { AuthUser } from "@/features/auth/types/auth"
import { toActionResult } from "@/shared/lib/action-result"

import { getTaskService } from "../services"
import type { TaskService } from "../services/task-service"
import type { SeenTask, TaskInput } from "../types/task"

async function run<T>(
  work: (tasks: TaskService, user: AuthUser) => Promise<T>
) {
  // Outside `toActionResult`, which would swallow the redirect to login.
  const user = await requireUser("/home")
  return toActionResult(() => work(getTaskService(), user))
}

export async function addTaskAction(
  circleId: string,
  input: TaskInput,
  newId: string
) {
  return run((tasks, user) => tasks.add(user, circleId, input, newId))
}

export async function editTaskAction(
  circleId: string,
  taskId: string,
  input: TaskInput,
  seen: SeenTask
) {
  return run((tasks, user) => tasks.edit(user, circleId, taskId, input, seen))
}

export async function takeTaskAction(circleId: string, taskId: string) {
  return run((tasks, user) => tasks.take(user, circleId, taskId))
}

/** Answers with the next date of one that repeats. */
export async function completeTaskAction(
  circleId: string,
  taskId: string,
  seenDueOn: string | null
) {
  return run((tasks, user) => tasks.complete(user, circleId, taskId, seenDueOn))
}

export async function reopenTaskAction(circleId: string, taskId: string) {
  return run((tasks, user) => tasks.reopen(user, circleId, taskId))
}

export async function removeTaskAction(circleId: string, taskId: string) {
  return run((tasks, user) => tasks.remove(user, circleId, taskId))
}

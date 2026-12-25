import "server-only"

import { D1CircleRepository } from "@/features/circles/repositories/d1-circle-repository"
import { D1PersonRepository } from "@/features/persons/repositories/d1-person-repository"
import { getDatabase } from "@/infrastructure/database"
import { RateLimiter } from "@/infrastructure/database/rate-limiter"
import { getFileStore } from "@/infrastructure/storage"

import { D1PhotoRepository } from "../repositories/d1-photo-repository"
import { D1PersonalTaskRepository } from "../repositories/d1-personal-task-repository"
import { D1TaskRepository } from "../repositories/d1-task-repository"
import { PersonalTaskService } from "./personal-task-service"
import { ReceiptPhotos } from "./receipt-photos"
import { TaskService } from "./task-service"

/** The only file in this feature that names concrete classes. */
export function getTaskService() {
  const db = getDatabase()
  return new TaskService({
    repository: new D1TaskRepository(db),
    circles: new D1CircleRepository(db),
    persons: new D1PersonRepository(db),
    photos: getReceiptPhotos(),
    limiter: new RateLimiter(db),
  })
}

export function getPersonalTaskService() {
  const db = getDatabase()
  return new PersonalTaskService({
    repository: new D1PersonalTaskRepository(db),
    photos: getReceiptPhotos(),
    limiter: new RateLimiter(db),
  })
}

export function getReceiptPhotos() {
  const db = getDatabase()
  return new ReceiptPhotos({
    repository: new D1PhotoRepository(db),
    files: getFileStore(),
    limiter: new RateLimiter(db),
  })
}

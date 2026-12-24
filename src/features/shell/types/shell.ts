import type { CircleRole } from "@/features/circles/types/circle"

export type ShellUser = {
  displayName: string
  email: string
  avatarId: string | null
  isSuperAdmin: boolean
}
export type ShellCircle = { id: string; name: string; role: CircleRole }

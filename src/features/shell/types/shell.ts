import type { CircleRole } from "@/features/circles/types/circle"
import type { IconName } from "@/shared/lib/icon-names"

export type ShellUser = {
  displayName: string
  email: string
  avatarId: string | null
  isSuperAdmin: boolean
}
export type ShellBusiness = {
  id: string
  name: string
  icon: IconName | null
}
export type ShellCircle = {
  id: string
  name: string
  role: CircleRole
  icon: IconName | null
}

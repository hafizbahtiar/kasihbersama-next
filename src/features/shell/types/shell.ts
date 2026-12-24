import type { CircleRole } from "@/features/circles/types/circle"

export type ShellUser = { displayName: string; email: string }
export type ShellCircle = { id: string; name: string; role: CircleRole }

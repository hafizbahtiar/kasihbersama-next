import type { CircleRole } from "../types/circle"

export const ROLE_LABELS: Record<CircleRole, string> = {
  owner: "Pemilik",
  admin: "Pentadbir",
  caregiver: "Ahli biasa",
  viewer: "Pemerhati",
}

export const ROLE_DESCRIPTIONS: Record<CircleRole, string> = {
  owner: "Mengurus semuanya, termasuk memadam circle.",
  admin: "Mengurus orang dijaga, ahli biasa dan pemerhati.",
  caregiver: "Menambah dan mengambil tugasan serta giliran.",
  viewer: "Melihat sahaja.",
}

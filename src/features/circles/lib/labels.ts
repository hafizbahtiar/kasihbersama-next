import type { CircleRole } from "../types/circle"

export const ROLE_LABELS: Record<CircleRole, string> = {
  owner: "Pemilik",
  admin: "Pentadbir",
  caregiver: "Ahli biasa",
  viewer: "Pemerhati",
}

export const ROLE_DESCRIPTIONS: Record<CircleRole, string> = {
  owner: "Mengurus semuanya, termasuk memadam circle.",
  admin: "Mengurus profil keluarga, ahli biasa dan pemerhati.",
  caregiver:
    "Menambah acara, serta menambah dan mengambil tugasan dan giliran.",
  viewer: "Melihat sahaja.",
}

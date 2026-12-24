import type { CircleRole } from "../types/circle"

export const ROLE_LABELS: Record<CircleRole, string> = {
  owner: "Pemilik",
  admin: "Pentadbir",
  caregiver: "Penjaga",
  viewer: "Pemerhati",
}

export const ROLE_DESCRIPTIONS: Record<CircleRole, string> = {
  owner: "Mengurus semuanya, termasuk memadam circle.",
  admin: "Mengurus orang dijaga, penjaga dan pemerhati.",
  caregiver: "Menambah, mengambil dan menyelesaikan tugasan.",
  viewer: "Melihat sahaja.",
}

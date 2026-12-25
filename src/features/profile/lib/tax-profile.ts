import type { TaxIdType, TaxProfile } from "../types/tax-profile.ts"

export const ID_LABELS: Record<TaxIdType, string> = {
  NRIC: "No. MyKad",
  PASSPORT: "No. pasport",
  ARMY: "No. tentera",
  BRN: "No. pendaftaran SSM",
}
export const kindOf = (idType: TaxIdType) =>
  idType === "BRN" ? "Perniagaan" : "Peribadi"

/** To paste into a message to the shop. */
export const asMessage = (profile: TaxProfile) =>
  [
    ["Nama", profile.name],
    ["TIN", profile.tin],
    [ID_LABELS[profile.idType], profile.idNumber],
    ["No. SST", profile.sstNo],
    ["Alamat", profile.address],
    ["Telefon", profile.phone],
    ["E-mel", profile.email],
  ]
    .filter(([, value]) => value)
    .map(([label, value]) => `${label}: ${value}`)
    .join("\n")

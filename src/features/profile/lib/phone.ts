import { AppError } from "../../../shared/lib/app-error.ts"
import { cleanPhone } from "../../../shared/lib/format-phone.ts"
import { asId } from "../../circles/services/access.ts"

/** Null when empty. */
export function parsePhone(value: unknown) {
  const phone = cleanPhone(asId(value))
  if (!phone) {
    return null
  }
  if (!/^\+?\d{8,15}$/.test(phone)) {
    throw new AppError(
      "profile.phone.invalid",
      "Isi nombor telefon yang betul, contohnya 012-345 6789."
    )
  }
  return phone
}

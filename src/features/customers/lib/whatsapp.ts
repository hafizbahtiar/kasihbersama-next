/** Undefined for a number that cannot be on it, such as a Malaysian landline. */
export function whatsappLink(phone: string) {
  const digits = phone.replace(/^\+/, "").replace(/^0/, "60")
  const isMalaysian = digits.startsWith("60")
  return (isMalaysian ? digits.startsWith("601") : phone.startsWith("+"))
    ? `https://wa.me/${digits}`
    : undefined
}

/** Digits before the dash, and before the space, by how the number starts. */
const GROUPS: [RegExp, [area: number, middle: number]][] = [
  [/^01[15]/, [3, 4]],
  [/^01/, [3, 3]],
  [/^03/, [2, 4]],
  [/^08/, [3, 3]],
  [/^0/, [2, 3]],
]

/**
 * A number the way people write it, such as 012-345 6789. Also for one still
 * being typed. A foreign one keeps its digits, as each country groups its own.
 */
export function formatPhone(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 15)
  if (!value.trim().startsWith("+")) {
    return group(digits)
  }
  // After +60 the number goes on without its zero.
  return digits.startsWith("60") && digits.length > 2
    ? `+60 ${group(`0${digits.slice(2)}`).slice(1)}`
    : `+${digits}`
}

function group(digits: string) {
  const sizes = GROUPS.find(([start]) => start.test(digits))?.[1]
  if (!sizes) {
    return digits
  }
  const [area, middle] = sizes
  const first = digits.slice(0, area)
  const second = digits.slice(area, area + middle)
  const last = digits.slice(area + middle)
  return `${first}${second && `-${second}`}${last && ` ${last}`}`
}

/** One way to keep it: a Malaysian number always starts with 0. */
export const cleanPhone = (value: string) =>
  value.replace(/[\s()-]/g, "").replace(/^(\+60|60)0?/, "0")

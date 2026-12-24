/**
 * What to count requests by. One home or server can hold a whole range of IPv6
 * addresses, so those are grouped by /56; an IPv4 address stands for itself.
 */
export function networkOf(ip: string) {
  if (!ip.includes(":")) {
    return ip
  }
  if (ip.includes(".")) {
    // IPv4 written as IPv6, such as ::ffff:203.0.113.1.
    return ip.slice(ip.lastIndexOf(":") + 1)
  }
  const [head, tail] = ip.split("::")
  const start = head ? head.split(":") : []
  const end = tail ? tail.split(":") : []
  const gap =
    tail === undefined ? 0 : Math.max(0, 8 - start.length - end.length)
  const groups = [...start, ...Array<string>(gap).fill("0"), ...end].map(
    (group) => parseInt(group, 16)
  )
  const [a, b, c, d] = groups
  return `${[a, b, c, d & 0xff00].map((group) => group.toString(16)).join(":")}::/56`
}

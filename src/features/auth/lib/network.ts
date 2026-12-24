/**
 * What to count requests by. One home or server can hold a whole range of IPv6
 * addresses, so those are grouped by /56; an IPv4 address stands for itself.
 */
export function networkOf(ip: string) {
  if (!ip.includes(":")) {
    return ip
  }
  // The last four bytes may be written as IPv4, such as ::ffff:203.0.113.1.
  const plain = ip.replace(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/, (_, ...bytes) => {
    const [a, b, c, d] = bytes.map(Number)
    return `${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`
  })
  const [head, tail] = plain.split("::")
  const start = head ? head.split(":") : []
  const end = tail ? tail.split(":") : []
  const gap =
    tail === undefined ? 0 : Math.max(0, 8 - start.length - end.length)
  const groups = [...start, ...Array<string>(gap).fill("0"), ...end].map(
    (group) => parseInt(group, 16)
  )
  if (groups.slice(0, 5).every((group) => !group) && groups[5] === 0xffff) {
    return groups
      .slice(6)
      .flatMap((group) => [group >> 8, group & 0xff])
      .join(".")
  }
  const [a, b, c, d] = groups
  return `${[a, b, c, d & 0xff00].map((group) => group.toString(16)).join(":")}::/56`
}

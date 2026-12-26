export type Plan = {
  name: string
  /** Circles someone is in, whether they created them or joined. */
  circles: number
  addresses: number
  /** Their own, from their tax details. */
  businesses: number
}

const PLANS = {
  free: { name: "Percuma", circles: 3, addresses: 10, businesses: 3 },
} satisfies Record<string, Plan>

/**
 * What someone may have. Every limit that a paid plan could raise is asked for
 * here, so once there are others only this looks up which one is theirs.
 * Someone already over a limit keeps what they have, and cannot add more.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- see above
export const planOf = (user: { id: string }): Plan => PLANS.free

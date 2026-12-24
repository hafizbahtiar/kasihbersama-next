import type { CalendarItem } from "../types/calendar.ts"
import { addDays } from "../../../shared/lib/days.ts"

const DAY = 24 * 60
/** Shorter ones could not be read or pressed. */
const SHORTEST = 30
/** For an event without an end. */
const EVENT = 60

/** In minutes from midnight. `lane` is its place among `lanes` side by side. */
export type Block = {
  item: CalendarItem
  /** The rest of one that began the night before. */
  isRest: boolean
  start: number
  end: number
  lane: number
  lanes: number
}

const minutes = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3))

/** Whether it began the evening before `day` and ends on it, after midnight. */
export const isRestOn = (
  { day: began, startsAt, endsAt }: CalendarItem,
  day: string
) =>
  !!startsAt &&
  !!endsAt &&
  endsAt <= startsAt &&
  endsAt > "00:00" &&
  addDays(began, 1) === day

/** What has a time on `day`, with the rest of what began the night before. */
export function blocksOf(items: CalendarItem[], day: string): Block[] {
  const blocks = items
    .flatMap((item) => {
      if (!item.startsAt) {
        return []
      }
      const start = minutes(item.startsAt)
      const end = item.endsAt ? minutes(item.endsAt) : start + EVENT
      const isOvernight = end <= start
      if (item.day === day) {
        return [{ item, isRest: false, start, end: isOvernight ? DAY : end }]
      }
      return isRestOn(item, day) ? [{ item, isRest: true, start: 0, end }] : []
    })
    .map(({ item, isRest, ...block }) => {
      const start = Math.min(block.start, DAY - SHORTEST)
      const end = Math.min(Math.max(block.end, start + SHORTEST), DAY)
      return { item, isRest, start, end, lane: 0, lanes: 1 }
    })
    .sort((a, b) => a.start - b.start || b.end - a.end)

  // Those that overlap, directly or through another, share the width.
  let group: Block[] = []
  let laneEnds: number[] = []
  for (const block of blocks) {
    if (laneEnds.every((end) => end <= block.start)) {
      group = []
      laneEnds = []
    }
    const free = laneEnds.findIndex((end) => end <= block.start)
    block.lane = free < 0 ? laneEnds.length : free
    laneEnds[block.lane] = block.end
    group.push(block)
    for (const other of group) {
      other.lanes = laneEnds.length
    }
  }
  return blocks
}

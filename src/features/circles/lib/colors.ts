import type { CircleColor, CircleSummary } from "../types/circle"

/** `chip` holds text, `dot` stands beside it. */
export const COLORS: Record<
  CircleColor,
  { label: string; dot: string; chip: string }
> = {
  teal: {
    label: "Hijau kebiruan",
    dot: "bg-teal-500",
    chip: "bg-teal-100 text-teal-900 hover:bg-teal-200 hover:text-teal-900 dark:bg-teal-900 dark:text-teal-100 dark:hover:bg-teal-800 dark:hover:text-teal-100",
  },
  blue: {
    label: "Biru",
    dot: "bg-blue-500",
    chip: "bg-blue-100 text-blue-900 hover:bg-blue-200 hover:text-blue-900 dark:bg-blue-900 dark:text-blue-100 dark:hover:bg-blue-800 dark:hover:text-blue-100",
  },
  violet: {
    label: "Ungu",
    dot: "bg-violet-500",
    chip: "bg-violet-100 text-violet-900 hover:bg-violet-200 hover:text-violet-900 dark:bg-violet-900 dark:text-violet-100 dark:hover:bg-violet-800 dark:hover:text-violet-100",
  },
  pink: {
    label: "Merah jambu",
    dot: "bg-pink-500",
    chip: "bg-pink-100 text-pink-900 hover:bg-pink-200 hover:text-pink-900 dark:bg-pink-900 dark:text-pink-100 dark:hover:bg-pink-800 dark:hover:text-pink-100",
  },
  red: {
    label: "Merah",
    dot: "bg-red-500",
    chip: "bg-red-100 text-red-900 hover:bg-red-200 hover:text-red-900 dark:bg-red-900 dark:text-red-100 dark:hover:bg-red-800 dark:hover:text-red-100",
  },
  orange: {
    label: "Jingga",
    dot: "bg-orange-500",
    chip: "bg-orange-100 text-orange-900 hover:bg-orange-200 hover:text-orange-900 dark:bg-orange-900 dark:text-orange-100 dark:hover:bg-orange-800 dark:hover:text-orange-100",
  },
  lime: {
    label: "Hijau muda",
    dot: "bg-lime-500",
    chip: "bg-lime-100 text-lime-900 hover:bg-lime-200 hover:text-lime-900 dark:bg-lime-900 dark:text-lime-100 dark:hover:bg-lime-800 dark:hover:text-lime-100",
  },
  cyan: {
    label: "Biru muda",
    dot: "bg-cyan-500",
    chip: "bg-cyan-100 text-cyan-900 hover:bg-cyan-200 hover:text-cyan-900 dark:bg-cyan-900 dark:text-cyan-100 dark:hover:bg-cyan-800 dark:hover:text-cyan-100",
  },
}

/**
 * Each circle's colour by its id. One without a pick has its own too, which only
 * changes when that very colour is picked for another circle.
 */
export function colorsOf(circles: Pick<CircleSummary, "id" | "color">[]) {
  const all = Object.keys(COLORS) as CircleColor[]
  const picked = circles.map(({ color }) => color)
  // By id, so that dragging the circles around changes nothing.
  const sorted = circles.toSorted((a, b) => (a.id < b.id ? -1 : 1))
  const colors = sorted.map(({ color }, at) => color ?? all[at % all.length])
  sorted.forEach(({ color }, at) => {
    if (!color && picked.includes(colors[at])) {
      colors[at] = all.find((key) => !colors.includes(key)) ?? colors[at]
    }
  })
  return Object.fromEntries(
    sorted.map(({ id }, at) => [id, colors[at]])
  ) as Record<string, CircleColor>
}

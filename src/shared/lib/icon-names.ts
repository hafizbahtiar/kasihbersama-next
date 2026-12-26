/** What a circle or a business can be marked with. The database checks these. */
export const ICON_NAMES = [
  "people",
  "house",
  "heart",
  "baby",
  "palm",
  "paw",
  "school",
  "book",
  "plane",
  "car",
  "star",
  "store",
  "food",
  "cake",
  "coffee",
  "clothes",
  "scissors",
  "flower",
  "palette",
  "camera",
  "laptop",
  "tools",
  "truck",
  "box",
] as const
export type IconName = (typeof ICON_NAMES)[number]

export const asIconName = (value: unknown) =>
  ICON_NAMES.find((name) => name === value)

/** What money was spent on: first what is billed, then what is bought. */
const BILLS = [
  { value: "electricity", label: "Elektrik" },
  { value: "water", label: "Air" },
  { value: "internet", label: "Internet dan telefon" },
  { value: "housing", label: "Rumah" },
  { value: "insurance", label: "Insurans" },
  { value: "fees", label: "Yuran" },
  { value: "other_bill", label: "Bil lain" },
] as const
const SPENDING = [
  { value: "groceries", label: "Barang dapur" },
  { value: "dining", label: "Makan luar" },
  { value: "transport", label: "Petrol dan tol" },
  { value: "health", label: "Kesihatan" },
  { value: "children", label: "Anak dan sekolah" },
  { value: "other", label: "Belanja lain" },
] as const

/** The likeliest first. Anything may be picked for either. */
export const BILL_CATEGORIES = [...BILLS, ...SPENDING]
export const RECEIPT_CATEGORIES = [...SPENDING, ...BILLS]

export type Category = (typeof BILL_CATEGORIES)[number]["value"]

export const isCategory = (value: unknown): value is Category =>
  BILL_CATEGORIES.some((each) => each.value === value)

export const categoryLabel = (category: Category) =>
  BILL_CATEGORIES.find(({ value }) => value === category)!.label

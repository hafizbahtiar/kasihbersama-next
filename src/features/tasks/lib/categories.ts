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

/** What a business spends on. Never offered for a household, nor the other way. */
export const BUSINESS_CATEGORIES = [
  { value: "stock", label: "Stok dan bahan" },
  { value: "packaging", label: "Pembungkusan" },
  { value: "delivery", label: "Penghantaran" },
  { value: "advertising", label: "Iklan" },
  { value: "premises", label: "Sewa" },
  { value: "equipment", label: "Peralatan" },
  { value: "utilities", label: "Bil dan utiliti" },
  { value: "other_business", label: "Lain-lain" },
] as const

/** The likeliest first. Anything may be picked for either. */
export const BILL_CATEGORIES = [...BILLS, ...SPENDING]
export const RECEIPT_CATEGORIES = [...SPENDING, ...BILLS]

const ALL = [...BILL_CATEGORIES, ...BUSINESS_CATEGORIES]

export type HomeCategory = (typeof BILL_CATEGORIES)[number]["value"]
export type Category = (typeof ALL)[number]["value"]

export const isCategory = (value: unknown): value is HomeCategory =>
  BILL_CATEGORIES.some((each) => each.value === value)

export const isBusinessCategory = (value: unknown): value is Category =>
  BUSINESS_CATEGORIES.some((each) => each.value === value)

export const categoryLabel = (category: Category) =>
  ALL.find(({ value }) => value === category)!.label

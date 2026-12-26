/** The pages of a business, in the order they are listed. The first is its overview. */
export const BUSINESS_PAGES = [
  { slug: "", title: "Ringkasan" },
  { slug: "bills", title: "Bil" },
  { slug: "customers", title: "Pelanggan" },
  { slug: "settings", title: "Tetapan" },
] as const

type BusinessSlug = (typeof BUSINESS_PAGES)[number]["slug"]

/** Without a page: the overview. */
export const businessPath = (id: string, slug: BusinessSlug = "") =>
  `/businesses/${encodeURIComponent(id)}${slug && `/${slug}`}`

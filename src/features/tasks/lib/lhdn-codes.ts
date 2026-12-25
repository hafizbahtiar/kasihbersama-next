/**
 * LHDN's own codes for e-invoices, from sdk.myinvois.hasil.gov.my/codes, as on
 * 2026-12-25. Stored as they are, so nothing needs translating later.
 */
export const PAYMENT_MODES = [
  { value: "01", label: "Tunai" },
  { value: "02", label: "Cek" },
  { value: "03", label: "Pindahan bank" },
  { value: "04", label: "Kad kredit" },
  { value: "05", label: "Kad debit" },
  { value: "06", label: "e-Dompet" },
  { value: "07", label: "Bank digital" },
  { value: "08", label: "Lain-lain" },
]

export const TAX_TYPES = [
  { value: "01", label: "Cukai jualan" },
  { value: "02", label: "Cukai perkhidmatan" },
  { value: "03", label: "Cukai pelancongan" },
  { value: "04", label: "Cukai barang bernilai tinggi" },
  { value: "05", label: "Cukai jualan barang bernilai rendah" },
  { value: "06", label: "Tidak berkenaan" },
  { value: "E", label: "Dikecualikan cukai" },
]

/** What a family may buy: the rest are for businesses, like self-billing. */
export const ITEM_CODES = [
  { value: "001", label: "Peralatan penyusuan" },
  { value: "002", label: "Taska dan tadika" },
  { value: "003", label: "Komputer, telefon pintar atau tablet" },
  { value: "007", label: "Derma" },
  { value: "010", label: "Yuran pendidikan" },
  { value: "013", label: "Keahlian gim" },
  { value: "014", label: "Insurans pendidikan dan perubatan" },
  { value: "015", label: "Takaful atau insurans hayat" },
  { value: "017", label: "Langganan internet" },
  { value: "018", label: "Tanah dan bangunan" },
  { value: "019", label: "Pemeriksaan dan rawatan masalah pembelajaran" },
  { value: "020", label: "Pemeriksaan perubatan atau vaksin" },
  { value: "021", label: "Rawatan penyakit serius" },
  { value: "022", label: "Lain-lain" },
  { value: "024", label: "Skim persaraan swasta atau anuiti" },
  { value: "025", label: "Kenderaan bermotor" },
  { value: "026", label: "Buku, majalah dan surat khabar" },
  { value: "028", label: "Sewa kenderaan bermotor" },
  { value: "029", label: "Pengecasan kenderaan elektrik" },
  { value: "030", label: "Pembaikan dan penyelenggaraan" },
  { value: "038", label: "Peralatan, kemudahan dan latihan sukan" },
  { value: "039", label: "Peralatan sokongan orang kurang upaya" },
  { value: "040", label: "Caruman sukarela kumpulan wang simpanan" },
  { value: "041", label: "Pemeriksaan atau rawatan gigi" },
  { value: "042", label: "Rawatan kesuburan" },
  {
    value: "043",
    label: "Penjagaan di rumah, pusat jagaan harian atau kediaman",
  },
  { value: "044", label: "Baucar dan kad hadiah" },
]

type Codes = { value: string; label: string }[]

export const isCode = (codes: Codes, value: unknown): value is string =>
  codes.some((code) => code.value === value)
export const codeLabel = (codes: Codes, value: string) =>
  codes.find((code) => code.value === value)?.label ?? value

/** A company's starts with one or two letters, a person's with IG. */
export const TIN = /^(?=.{8,14}$)[A-Z]{1,2}\d+$/
export const isTin = (value: string) => TIN.test(value)

/**
 * One's own TIN as LHDN's FAQ wants it: `IG` for a person, no zeros after the
 * letters, and a zero at the end of any other.
 */
export function cleanTin(value: string) {
  const [, letters, digits] = /^([A-Z]{1,2})0*(\d+)$/.exec(value) ?? []
  if (!letters) {
    return value
  }
  return ["IG", "OG", "SG"].includes(letters)
    ? `IG${digits}`
    : `${letters}${digits}${digits.endsWith("0") ? "" : "0"}`
}

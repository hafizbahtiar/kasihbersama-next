import { AppError } from "../../../shared/lib/app-error.ts"
import { formatTime } from "../../../shared/lib/days.ts"
import {
  formatDay,
  inMalaysia,
  isDay,
} from "../../../shared/lib/format-date.ts"
import { formatSen } from "../../../shared/lib/format-money.ts"
import { asNumber, parseSen } from "../../../shared/lib/parse-number.ts"
import type {
  EInvoiceStep,
  ReceiptDetails,
  ReceiptDetailsInput,
  ReceiptTax,
  ReceiptTaxInput,
} from "../types/task.ts"
import { EINVOICE_STEPS } from "./e-invoice.ts"
import {
  codeLabel,
  isCode,
  PAYMENT_MODES,
  TAX_TYPES,
  TIN,
} from "./lhdn-codes.ts"

export const NO_DETAILS: ReceiptDetailsInput = {
  sellerName: "",
  sellerTin: "",
  sellerRegNo: "",
  sellerSstNo: "",
  number: "",
  time: "",
  paidWith: "",
  discount: "",
  serviceCharge: "",
  taxes: [],
  rounding: "",
  eInvoiceLink: "",
  eInvoiceStep: "",
  eInvoiceDay: "",
  eInvoiceTime: "",
}
/** Those of one text each. */
type DetailName = Exclude<keyof ReceiptDetailsInput, "taxes">
export const DETAIL_NAMES = Object.keys(NO_DETAILS).filter(
  (name) => name !== "taxes"
) as DetailName[]

/** Far more than any receipt has. */
export const MAX_TAXES = 10

/** LHDN prints it as a QR code: {address}/{document}/share/{long id}. */
const SHARED =
  /^https:\/\/myinvois\.hasil\.gov\.my\/([A-Z0-9]{20,40})\/share\/([A-Za-z0-9]{20,100})\/?$/

export const isEInvoiceLink = (text: string) => SHARED.test(text)
export const eInvoiceLink = ({ id, key }: { id: string; key: string }) =>
  `https://myinvois.hasil.gov.my/${id}/share/${key}`

/**
 * What a receipt prints besides its total, named and coded as LHDN's e-invoice
 * does. Null when nothing was filled in.
 */
export function parseDetails(raw: unknown): ReceiptDetails | null {
  const fields = (raw ?? {}) as Record<string, unknown>
  const text = (name: DetailName) =>
    typeof fields[name] === "string"
      ? fields[name].replace(/[\s\p{C}]+/gu, " ").trim()
      : ""
  const matching = (name: DetailName, pattern: RegExp, message: string) => {
    const value = text(name)
    if (value && !pattern.test(value)) {
      throw invalid(message)
    }
    return value || null
  }
  /** Numbers are printed with spaces, in either case. */
  const number = (
    name: "sellerTin" | "sellerRegNo" | "sellerSstNo",
    pattern: RegExp,
    message: string
  ) => {
    const value = text(name).replaceAll(" ", "").toUpperCase()
    if (value && !pattern.test(value)) {
      throw invalid(message)
    }
    return value || null
  }
  const paidWith = text("paidWith")
  if (paidWith && !isCode(PAYMENT_MODES, paidWith)) {
    throw invalid("Pilih cara bayar daripada senarai.")
  }
  const sen = (name: "discount" | "serviceCharge") =>
    parseSen(text(name), "receipt.details.invalid")

  const rounding = text("rounding")
  const roundingSen = parseSen(
    asNumber(rounding.replace(/^[-+]/, "")),
    "receipt.details.invalid"
  )
  const shared = SHARED.exec(text("eInvoiceLink"))
  if (text("eInvoiceLink") && !shared) {
    throw invalid(
      "Pautan e-Invois mesti daripada kod QR LHDN: https://myinvois.hasil.gov.my/..."
    )
  }
  const step = text("eInvoiceStep")
  if (step && !EINVOICE_STEPS.some(({ value }) => value === step)) {
    throw invalid("Pilih status e-Invois daripada senarai.")
  }
  const eInvoiceAt = parseValidated(text("eInvoiceDay"), text("eInvoiceTime"))
  const details: ReceiptDetails = {
    sellerName: matching(
      "sellerName",
      /^.{1,300}$/u,
      "Nama penjual terlalu panjang."
    ),
    sellerTin: number(
      "sellerTin",
      TIN,
      "Semak TIN penjual. Contohnya C2584563200."
    ),
    sellerRegNo: number(
      "sellerRegNo",
      /^[A-Z0-9-]{4,20}$/,
      "Semak nombor pendaftaran penjual. Contohnya 202001234567."
    ),
    sellerSstNo: number(
      "sellerSstNo",
      /^[A-Z0-9;-]{4,35}$/,
      "Semak nombor SST penjual. Contohnya W10-1808-32000001."
    ),
    number: matching(
      "number",
      /^.{1,50}$/u,
      "Nombor resit tidak lebih 50 aksara."
    ),
    time: matching("time", /^([01]\d|2[0-3]):[0-5]\d$/, "Isi masa yang betul."),
    paidWith: paidWith || null,
    discountSen: sen("discount") || null,
    serviceChargeSen: sen("serviceCharge") || null,
    taxes: parseTaxes(fields.taxes),
    roundingSen:
      (roundingSen &&
        (rounding.startsWith("-") ? -roundingSen : roundingSen)) ||
      null,
    eInvoice: shared && { id: shared[1], key: shared[2] },
    // Whoever has its link or the time on it has received it.
    eInvoiceStep:
      shared || eInvoiceAt ? "received" : (step as EInvoiceStep) || null,
    eInvoiceAt,
  }
  return Object.values(details).some((value) => value !== null) ? details : null
}

function parseValidated(day: string, time: string) {
  if (!day && !time) {
    return null
  }
  const at = `${day}T${time}`
  const now = inMalaysia(new Date())
  if (
    !isDay(day) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
    at > `${now.day}T${now.time}`
  ) {
    throw invalid(
      "Isi tarikh dan masa LHDN mengesahkan e-Invois itu, tidak lewat daripada sekarang."
    )
  }
  return at
}

/** Null when there is none. */
function parseTaxes(raw: unknown): ReceiptTax[] | null {
  const rows: unknown[] = Array.isArray(raw) ? raw : []
  if (rows.length > MAX_TAXES) {
    throw invalid(`Paling banyak ${MAX_TAXES} cukai bagi satu resit.`)
  }
  const taxes = rows
    .map((row) => {
      const { type, rate, amount } = (row ?? {}) as Partial<ReceiptTaxInput>
      if (type && !isCode(TAX_TYPES, type)) {
        throw invalid("Pilih jenis cukai daripada senarai.")
      }
      const percent = typeof rate === "string" ? rate.replace(/[\s%]/g, "") : ""
      if (
        percent &&
        !(/^\d{1,3}(\.\d{1,2})?$/.test(percent) && Number(percent) <= 100)
      ) {
        throw invalid("Isi kadar cukai dalam peratus, contohnya 8.")
      }
      return {
        type: type || null,
        rate: percent ? Number(percent) : null,
        amountSen: parseSen(amount, "receipt.details.invalid"),
      }
    })
    .filter((tax) => Object.values(tax).some((value) => value !== null))
  return taxes.length ? taxes : null
}

/** "3 cukai, 2 jenis" */
export const countTaxes = (taxes: { type: string | null }[]) =>
  `${taxes.length} cukai, ${new Set(taxes.map(({ type }) => type)).size} jenis`

/** What fits of what was read: one wrong number does not cost the others. */
export const keepValid = (raw: ReceiptDetailsInput): ReceiptDetailsInput => {
  const valid = { ...NO_DETAILS }
  for (const name of DETAIL_NAMES) {
    try {
      const parsed = parseDetails({ [name]: raw[name] })
      valid[name] = asInput(parsed)[name]
    } catch {
      // Stays empty.
    }
  }
  valid.taxes = raw.taxes.slice(0, MAX_TAXES).flatMap((tax) => {
    try {
      return asInput(parseDetails({ taxes: [tax] })).taxes
    } catch {
      return []
    }
  })
  return valid
}

const typed = (sen: number | null) =>
  sen === null ? "" : (sen / 100).toFixed(2)

/** As a form shows it. */
export function asInput(details: ReceiptDetails | null): ReceiptDetailsInput {
  if (!details) {
    return NO_DETAILS
  }
  const { discountSen, serviceChargeSen, roundingSen } = details
  return {
    sellerName: details.sellerName ?? "",
    sellerTin: details.sellerTin ?? "",
    sellerRegNo: details.sellerRegNo ?? "",
    sellerSstNo: details.sellerSstNo ?? "",
    number: details.number ?? "",
    time: details.time ?? "",
    paidWith: details.paidWith ?? "",
    discount: typed(discountSen),
    serviceCharge: typed(serviceChargeSen),
    taxes: (details.taxes ?? []).map(({ type, rate, amountSen }) => ({
      type: type ?? "",
      rate: rate === null ? "" : String(rate),
      amount: typed(amountSen),
    })),
    rounding: typed(roundingSen),
    eInvoiceLink: details.eInvoice ? eInvoiceLink(details.eInvoice) : "",
    eInvoiceStep: details.eInvoiceStep ?? "",
    eInvoiceDay: details.eInvoiceAt?.slice(0, 10) ?? "",
    eInvoiceTime: details.eInvoiceAt?.slice(11) ?? "",
  }
}

/** Only what is there, with its label. */
export function describeDetails(details: ReceiptDetails) {
  const { discountSen, serviceChargeSen, roundingSen } = details
  const taxes = details.taxes ?? []
  const rows: [string, string | null | false][] = [
    ["Penjual", details.sellerName],
    ["TIN", details.sellerTin],
    ["No. pendaftaran", details.sellerRegNo],
    ["No. SST", details.sellerSstNo],
    ["No. resit", details.number],
    ["Masa", details.time && formatTime(details.time)],
    [
      "Cara bayar",
      details.paidWith && codeLabel(PAYMENT_MODES, details.paidWith),
    ],
    ["Diskaun", discountSen !== null && formatSen(discountSen)],
    [
      "Caj perkhidmatan",
      serviceChargeSen !== null && formatSen(serviceChargeSen),
    ],
    ...taxes.map(({ type, rate, amountSen }): [string, string] => [
      [
        type ? codeLabel(TAX_TYPES, type) : "Cukai",
        rate === null ? "" : `${rate}%`,
      ]
        .join(" ")
        .trim(),
      amountSen === null ? "Tidak dinyatakan" : formatSen(amountSen),
    ]),
    [
      "Jumlah cukai",
      taxes.length > 1 &&
        `${formatSen(taxes.reduce((sum, { amountSen }) => sum + (amountSen ?? 0), 0))} (${countTaxes(taxes)})`,
    ],
    [
      "Bundaran",
      roundingSen !== null &&
        `${roundingSen < 0 ? "-" : ""}${formatSen(Math.abs(roundingSen))}`,
    ],
  ]
  if (details.eInvoiceAt) {
    const [day, time] = details.eInvoiceAt.split("T")
    rows.push(["Disahkan LHDN", `${formatDay(day)}, ${formatTime(time)}`])
  }
  return rows.filter((row): row is [string, string] => Boolean(row[1]))
}

const invalid = (message: string) =>
  new AppError("receipt.details.invalid", message)

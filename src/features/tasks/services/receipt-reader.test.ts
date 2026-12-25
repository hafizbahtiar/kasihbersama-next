import assert from "node:assert/strict"
import { test } from "node:test"

import { encode } from "uqr"

import type { AiRequest } from "../../../infrastructure/ai/ai-model.ts"
import { OpenAiCompatibleModel } from "../../../infrastructure/ai/openai-compatible.ts"
import { readQr } from "../../../shared/lib/read-qr.ts"
import { testJpeg } from "../../../shared/lib/test-jpeg.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { understandQr } from "../lib/e-invoice-qr.ts"
import { lastDayToAsk, rejectUntil, stepOf } from "../lib/e-invoice.ts"
import { readReceiptAnswer } from "../lib/receipt-answer.ts"
import {
  asInput,
  describeDetails,
  NO_DETAILS,
  parseDetails,
} from "../lib/receipt-details.ts"
import { ReceiptReader } from "./receipt-reader.ts"

const user = { id: "u1" } as AuthUser
const jpeg = testJpeg()
const code = (expected: string) => (error: unknown) =>
  (error as { code?: string }).code === expected
const limiter = (allowed = 99) => ({ allow: async () => allowed-- > 0 })
const answering = (text: string, seen: AiRequest[] = []) => ({
  complete: async (request: AiRequest) => {
    seen.push(request)
    return text
  },
})
const good = {
  is_receipt: true,
  shop: "Kedai Pak Mat",
  category: "groceries",
  date: "2026-12-24",
  total: 94.35,
  items: [
    { name: "Telur", quantity: 2, price: 14.5, amount: 29 },
    { name: "Ikan", quantity: 0.755, price: 12.9, amount: 9.74 },
    { name: "Mi segera", quantity: 3, price: null, amount: 10 },
    { name: "Beras", quantity: null, price: null, amount: 35 },
  ],
}

test("an answer fills in the form, and lines keep their printed total", () => {
  const fenced = "```json\n" + JSON.stringify(good) + "\n```"
  assert.deepEqual(readReceiptAnswer(fenced), {
    // The ones below come to 83.74.
    warning:
      "Harga barang tidak sepadan dengan jumlah resit. Ada yang mungkin salah dibaca.",
    title: "Kedai Pak Mat",
    category: "groceries",
    paidOn: "2026-12-24",
    amount: "94.35",
    items: [
      { name: "Telur", quantity: "2", price: "14.50" },
      { name: "Ikan", quantity: "0.755", price: "12.90" },
      { name: "Mi segera (3)", quantity: "1", price: "10.00" },
      { name: "Beras", quantity: "1", price: "35.00" },
    ],
    details: NO_DETAILS,
  })
})

test("a discount or void comes off the item it is for", () => {
  const read = (total: number, items: [string, number][], more = {}) => {
    const draft = readReceiptAnswer(
      JSON.stringify({
        is_receipt: true,
        total,
        items: items.map(([name, amount]) => ({ name, amount })),
        ...more,
      })
    )!
    return [
      draft.items.map(({ name, price }) => `${name} ${price}`).join(", "),
      Boolean(draft.warning),
    ]
  }
  assert.deepEqual(
    read(
      70.2,
      [
        ["Vitamin", 45.9],
        ["Diskaun ahli", -9.18],
        ["Ubat", 38.5],
      ],
      { discount: 5, rounding: -0.02 }
    ),
    ["Vitamin 36.72, Ubat 38.50", false]
  )
  assert.deepEqual(
    read(21.4, [
      ["Kopi", 16.8],
      ["Teh", 21.4],
      ["VOID KOPI", -16.8],
    ]),
    ["Teh 21.40", false]
  )
  // Not the case, which costs less than what comes off.
  assert.deepEqual(
    read(2348, [
      ["Telefon", 3499],
      ["Sarung", 49],
      ["Trade in", -1200],
    ]),
    ["Telefon 2299.00, Sarung 49.00", false]
  )
  // Taxes on top, and already inside.
  const taxes = [{ type: "02", rate: 6, amount: 0.6 }]
  assert.deepEqual(read(10.6, [["Teh", 10]], { taxes }), ["Teh 10.00", false])
  assert.deepEqual(read(10, [["Teh", 10]], { taxes }), ["Teh 10.00", false])
  assert.deepEqual(read(12, [["Teh", 10]], { taxes }), ["Teh 10.00", true])
})

test("other money is never filled in as ringgit", () => {
  const read = readReceiptAnswer(
    JSON.stringify({
      ...good,
      currency: "SGD",
      discount: 1,
      service_charge: 2,
      rounding: 0.01,
      taxes: [{ type: "02", rate: 9, amount: 3 }],
    })
  )!
  assert.match(read.warning, /SGD/)
  assert.equal(read.amount, "")
  assert.equal(read.title, "Kedai Pak Mat")
  assert.deepEqual(new Set(read.items.map(({ price }) => price)), new Set([""]))
  assert.deepEqual(read.details, NO_DETAILS)
  for (const currency of ["MYR", "RM", null]) {
    assert.equal(
      readReceiptAnswer(JSON.stringify({ ...good, currency }))!.amount,
      "94.35"
    )
  }
})

test("whatever it answers, what does not fit stays empty", () => {
  for (const text of ["", "Sorry", "[]", "null", '{"total": 5}', "{{}"]) {
    assert.equal(readReceiptAnswer(text), undefined, text)
  }
  const odd = {
    is_receipt: true,
    shop: { a: 1 },
    category: "weapons",
    date: "2099-01-01",
    total: "RM 5",
    items: [null, 5, { name: 7 }, { name: "Roti", quantity: -1, amount: "x" }],
  }
  assert.deepEqual(readReceiptAnswer(JSON.stringify(odd)), {
    warning: "",
    title: "",
    category: "",
    paidOn: "",
    amount: "",
    items: [{ name: "Roti", quantity: "1", price: "" }],
    details: NO_DETAILS,
  })
})

test("only a real picture is sent, and only within the limits", async () => {
  const seen: AiRequest[] = []
  const model = answering(JSON.stringify(good), seen)
  await assert.rejects(
    new ReceiptReader({ model: undefined, limiter: limiter() }).read(
      user,
      jpeg
    ),
    code("receipt.read.off")
  )
  const reader = new ReceiptReader({ model, limiter: limiter(4) })
  await assert.rejects(
    reader.read(user, new Blob(["<svg>"])),
    code("receipt.photo.invalid")
  )
  assert.equal(seen.length, 0)
  assert.equal((await reader.read(user, jpeg)).amount, "94.35")
  // One person's limit still allows it, but everyone's together does not.
  await assert.rejects(reader.read(user, jpeg), code("rate_limit.exceeded"))
  assert.equal(seen.length, 1)
  await assert.rejects(
    new ReceiptReader({
      model: answering('{"is_receipt": false}'),
      limiter: limiter(),
    }).read(user, jpeg),
    code("receipt.read.not_receipt")
  )
  // An answer that makes no sense is not the picture's fault.
  await assert.rejects(
    new ReceiptReader({
      model: answering("Sorry"),
      limiter: limiter(),
    }).read(user, jpeg),
    code("receipt.read.failed")
  )
})

test("a provider's failure says nothing of the key or the picture", async () => {
  const calls: RequestInit[] = []
  const model = (
    response: () => Promise<Response>,
    reasoning: "off" | "high" = "off"
  ) =>
    new OpenAiCompatibleModel({
      baseUrl: "https://ai.test/v1",
      apiKey: "secret-key",
      model: "some/model",
      reasoning,
      sessionHeader: "Session",
      noStorageHeaders: { "No-Storage": "1" },
      fetcher: async (_url, init) => {
        calls.push(init!)
        return response()
      },
    })
  const ask = {
    system: "s",
    content: [{ type: "text" as const, text: "t" }],
    maxTokens: 5,
  }
  const answer = { choices: [{ message: { content: "ok" } }] }
  assert.equal(
    await model(async () => Response.json(answer)).complete(ask),
    "ok"
  )
  assert.ok(new Headers(calls[0].headers).get("Session"))
  assert.equal(new Headers(calls[0].headers).get("No-Storage"), "1")
  assert.equal(JSON.parse(String(calls[0].body)).max_tokens, 5)
  await model(async () => Response.json(answer), "high").complete(ask)
  const thinking = JSON.parse(String(calls[1].body))
  assert.equal(thinking.reasoning_effort, "high")
  // Thinking has room of its own, but not without an end.
  assert.equal(thinking.max_tokens, 10_005)
  assert.equal("temperature" in thinking, false)
  for (const response of [
    async () => new Response("secret-key was wrong", { status: 401 }),
    async () => Response.json({ choices: [] }),
    async () => new Response("<html>"),
    () => Promise.reject(new TypeError("secret-key")),
  ]) {
    await assert.rejects(
      model(response).complete(ask),
      (error: Error) =>
        error.name === "AiError" && !error.message.includes("secret-key")
    )
  }
})

test("LHDN's fields are kept when they fit, one by one", () => {
  const read = readReceiptAnswer(
    JSON.stringify({
      ...good,
      seller: "KEDAI PAK MAT SDN BHD",
      seller_tin: "c 2584563222",
      seller_reg_no: "202001234567 (1234567-X)",
      seller_sst_no: "W10-1808-32000001",
      number: "INV-0012",
      time: "25:00",
      paid_with: "06",
      service_charge: 8,
      taxes: [
        { type: "02", rate: 8, amount: 5.28 },
        { type: "SST", rate: 6, amount: 1.2 },
        { type: "01", rate: 5, amount: 0 },
        { type: "E", rate: null, amount: null },
        null,
      ],
      rounding: -0.02,
      items: [
        { name: "Buku", amount: 20, code: "026" },
        { name: "Teh", amount: 2, code: "999" },
      ],
    })
  )!
  assert.deepEqual(read.details, {
    ...NO_DETAILS,
    sellerName: "KEDAI PAK MAT SDN BHD",
    sellerTin: "C2584563222",
    sellerSstNo: "W10-1808-32000001",
    number: "INV-0012",
    paidWith: "06",
    serviceCharge: "8.00",
    taxes: [
      { type: "02", rate: "8", amount: "5.28" },
      { type: "", rate: "6", amount: "1.20" },
      { type: "E", rate: "", amount: "" },
    ],
    rounding: "-0.02",
  })
  assert.deepEqual(
    read.items.map(({ code }) => code),
    ["026", undefined]
  )
})

test("details go in and out of a form unchanged", () => {
  const link = `https://myinvois.hasil.gov.my/${"F9D425P6DS7D8IU0".padEnd(26, "A")}/share/${"aB3".repeat(15)}`
  const typed = {
    ...NO_DETAILS,
    number: "A1",
    discount: "1,250.50",
    rounding: "-0.02",
    taxes: [
      { type: "E", rate: "", amount: "0.00" },
      { type: "02", rate: "6", amount: "1.20" },
      { type: "", rate: "0", amount: "3.00" },
    ],
    eInvoiceLink: link,
    eInvoiceStep: "received",
    eInvoiceDay: "2026-12-01",
    eInvoiceTime: "14:05",
  }
  const details = parseDetails(typed)!
  assert.equal(details.discountSen, 125_050)
  assert.equal(details.roundingSen, -2)
  assert.deepEqual(asInput(details), { ...typed, discount: "1250.50" })
  const rows = describeDetails(details)
  assert.deepEqual(
    rows.find(([label]) => label === "Jumlah cukai"),
    ["Jumlah cukai", "RM 4.20 (3 cukai, 3 jenis)"]
  )
  assert.ok(rows.some(([label]) => label === "Cukai perkhidmatan 6%"))
  assert.equal(
    parseDetails({ taxes: [{ type: "", rate: "", amount: "" }] }),
    null
  )
  assert.equal(parseDetails(NO_DETAILS), null)
  assert.equal(parseDetails("x"), null)
  for (const wrong of [
    { eInvoiceLink: link.replace("hasil.gov.my", "hasil.gov.my.example.com") },
    { eInvoiceLink: "javascript:alert(1)" },
    { sellerTin: "123" },
    { paidWith: "99" },
    { taxes: [{ amount: "-1" }] },
    { taxes: [{ type: "99" }] },
    { taxes: [{ rate: "101" }] },
    { taxes: Array(11).fill({ amount: "1" }) },
    { time: "9pm" },
    { eInvoiceStep: "paid" },
    { eInvoiceDay: "2026-12-01" },
    { eInvoiceDay: "2099-12-01", eInvoiceTime: "14:05" },
    { number: "1".repeat(51) },
  ]) {
    assert.throws(() => parseDetails(wrong), /./, JSON.stringify(wrong))
  }
})

test("a QR code is LHDN's, a page to open, or neither", () => {
  const link = `https://myinvois.hasil.gov.my/${"F9D425P6DS7D8IU0".padEnd(26, "A")}/share/${"aB3".repeat(15)}`
  assert.deepEqual(understandQr(` ${link} `), { kind: "lhdn", link })
  assert.deepEqual(understandQr("https://kedai.example/e?id=1"), {
    kind: "shop",
    url: "https://kedai.example/e?id=1",
    host: "kedai.example",
  })
  // LHDN's name in front does not make it LHDN's.
  assert.equal(
    understandQr(link.replace("gov.my", "gov.my.kedai.example"))!.kind,
    "shop"
  )
  for (const other of [
    "",
    "00020101021126",
    "http://kedai.example",
    "javascript:alert(1)",
    "https://myinvois.hasil.gov.my@kedai.example/",
  ]) {
    assert.equal(understandQr(other), undefined, other)
  }
})

test("a QR code is read from a picture, and nothing from a blank one", () => {
  const { data, size } = encode("https://kedai.example/e?id=1", { border: 4 })
  const width = size * 6
  const image = new Uint8ClampedArray(width * width * 4).fill(255)
  for (let at = 0; at < width * width; at++) {
    const isDark =
      data[Math.floor(at / width / 6)][Math.floor((at % width) / 6)]
    image.fill(isDark ? 0 : 255, at * 4, at * 4 + 3)
  }
  assert.equal(
    readQr({ data: image, width, height: width }),
    "https://kedai.example/e?id=1"
  )
  assert.equal(
    readQr({ data: image.fill(255), width, height: width }),
    undefined
  )
})

test("an e-invoice is asked for within the month and rejected in 72 hours", () => {
  assert.equal(lastDayToAsk("2028-02-03"), "2028-02-29")
  assert.equal(lastDayToAsk("2026-12-31"), "2026-12-31")
  assert.equal(rejectUntil("2026-12-30T14:05"), "2027-01-02T14:05")
  // Kept before there were steps, or marked by its link.
  assert.equal(stepOf({ details: null }), null)
  assert.equal(parseDetails({ eInvoiceStep: "wanted" })!.eInvoiceStep, "wanted")
  assert.equal(
    parseDetails({
      eInvoiceStep: "asked",
      eInvoiceDay: "2026-12-01",
      eInvoiceTime: "14:05",
    })!.eInvoiceStep,
    "received"
  )
})

test("a code without quotes does not cost the whole receipt", () => {
  const read = readReceiptAnswer(
    '{"is_receipt": true, "shop": "Kedai", "total": 45.00, "paid_with": 05, "items": [{"name": "Buku", "amount": 45.00, "code": 026}]}'
  )!
  assert.equal(read.amount, "45.00")
  assert.equal(read.details.paidWith, "05")
  assert.equal(read.items[0].code, "026")
})

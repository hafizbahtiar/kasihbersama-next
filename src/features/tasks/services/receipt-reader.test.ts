import assert from "node:assert/strict"
import { test } from "node:test"

import type { AiRequest } from "../../../infrastructure/ai/ai-model.ts"
import { OpenAiCompatibleModel } from "../../../infrastructure/ai/openai-compatible.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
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
const jpeg = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 1])])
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
  const reader = new ReceiptReader({ model, limiter: limiter(3) })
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
      headers: { "No-Storage": "1" },
      fetcher: async (_url, init) => {
        calls.push(init!)
        return response()
      },
    })
  const ask = { system: "s", content: [{ type: "text" as const, text: "t" }] }
  const answer = { choices: [{ message: { content: "ok" } }] }
  assert.equal(
    await model(async () => Response.json(answer)).complete(ask),
    "ok"
  )
  assert.ok(new Headers(calls[0].headers).get("Session"))
  assert.equal(new Headers(calls[0].headers).get("No-Storage"), "1")
  await model(async () => Response.json(answer), "high").complete({
    ...ask,
    maxTokens: 5,
  })
  const thinking = JSON.parse(String(calls[1].body))
  assert.equal(thinking.reasoning_effort, "high")
  assert.equal("max_tokens" in thinking || "temperature" in thinking, false)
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

import { formatDate, formatDay } from "../../../shared/lib/format-date.ts"
import { formatSen } from "../../../shared/lib/format-money.ts"
import { formatPhone } from "../../../shared/lib/format-phone.ts"
import { formatTime } from "../../../shared/lib/days.ts"
import { LABELS } from "../../calendar/lib/labels.ts"
import { ROLE_LABELS } from "../../circles/lib/labels.ts"
import { ID_LABELS } from "../../profile/lib/tax-profile.ts"
import { categoryLabel } from "../../tasks/lib/categories.ts"
import { resultOf, saleTitle, soldSen } from "../../sales/lib/profit.ts"
import {
  monthTitle,
  totalsByCategory,
  totalSen,
} from "../../tasks/lib/payments.ts"
import {
  describeDetails,
  eInvoiceLink,
} from "../../tasks/lib/receipt-details.ts"
import { itemSen } from "../../tasks/lib/receipt-items.ts"
import { describeRepeat } from "../../tasks/lib/repeat.ts"
import {
  FUEL_LABELS,
  SERVICE_KIND_LABELS,
  TRANSMISSION_LABELS,
  VEHICLE_KIND_LABELS,
} from "../../vehicles/lib/labels.ts"
import type {
  OwnData,
  OwnEvent,
  OwnSale,
  OwnService,
  OwnTask,
} from "../types/account.ts"

type Fact = [label: string, value: string]
export type DataEntry = { title: string; facts: Fact[]; photoId?: string }
export type DataSection = {
  title: string
  /** Before the entries, its first row the headings. */
  table?: string[][]
  entries: DataEntry[]
}

/** Leaves out whatever was never filled in. */
const facts = (rows: [string, string | number | null | undefined | false][]) =>
  rows
    .filter(([, value]) => value || value === 0)
    .map(([label, value]): Fact => [label, String(value)])
const day = (value: string | null) => value && formatDay(value)
const time = (value: string | null) => value && formatTime(value)
const sen = (value: number | null) => value !== null && formatSen(value)
const km = (value: number | null) =>
  value !== null && `${value.toLocaleString("en-MY")} km`
const place = (circle: string | null) => circle ?? "Saya sahaja"

/** Everything in the file, in words, in the order it is shown. */
export function dataSections(data: OwnData): DataSection[] {
  const paid = data.tasks.filter(({ paidOn }) => paidOn)
  const whose = ({ circle, businessId }: OwnTask) =>
    data.taxProfiles.find(({ id }) => id === businessId)?.name ?? place(circle)
  const businessName = ({ businessId }: { businessId: string }) =>
    data.taxProfiles.find(({ id }) => id === businessId)?.name
  return [
    {
      title: "Akaun dan profil",
      entries: [
        {
          title: data.profile.displayName,
          facts: facts([
            ["E-mel", data.email],
            ["Telefon", data.profile.phone && formatPhone(data.profile.phone)],
            ["Tarikh lahir", day(data.profile.birthDate)],
            ["Mendaftar", formatDate(data.registeredAt)],
            ["Passkey", data.passkeys.join(", ")],
            ["Aplikasi pengesah", data.authenticators.join(", ")],
          ]),
        },
      ],
    },
    {
      title: "Circle",
      entries: data.circles.map(({ name, role, joinedAt }) => ({
        title: name,
        facts: facts([
          ["Peranan", ROLE_LABELS[role]],
          ["Menyertai", formatDate(joinedAt)],
        ]),
      })),
    },
    {
      title: "Alamat",
      entries: data.addresses.map(({ label, line, postcode, city, state }) => ({
        title: label,
        facts: facts([
          ["Alamat", line],
          ["Poskod", postcode],
          ["Bandar", city],
          ["Negeri", state],
        ]),
      })),
    },
    {
      title: "Maklumat cukai",
      entries: data.taxProfiles.map((profile) => ({
        title: profile.name,
        facts: facts([
          ["TIN", profile.tin],
          [ID_LABELS[profile.idType], profile.idNumber],
          ["No. SST", profile.sstNo],
          ["Alamat", profile.address],
          ["Telefon", profile.phone && formatPhone(profile.phone)],
          ["E-mel", profile.email],
          ["Disahkan LHDN", profile.checkedAt && formatDate(profile.checkedAt)],
        ]),
      })),
    },
    {
      title: "Kenderaan",
      entries: data.vehicles.map((vehicle) => ({
        title: vehicle.name,
        facts: facts([
          ["No. plat", vehicle.plate],
          ["Jenis", VEHICLE_KIND_LABELS[vehicle.kind]],
          ["Jenama", vehicle.brand],
          ["Model", vehicle.model],
          ["Varian", vehicle.variant],
          ["Tahun", vehicle.year],
          ["Warna", vehicle.color],
          ["Bahan api", vehicle.fuel && FUEL_LABELS[vehicle.fuel]],
          [
            "Transmisi",
            vehicle.transmission && TRANSMISSION_LABELS[vehicle.transmission],
          ],
          ["Enjin", vehicle.engineCc && `${vehicle.engineCc} cc`],
          ["No. casis", vehicle.chassisNumber],
          ["No. enjin", vehicle.engineNumber],
          ["Cukai jalan sah hingga", day(vehicle.roadTaxOn)],
          ["Insurans sah hingga", day(vehicle.insuranceOn)],
        ]),
      })),
    },
    {
      title: "Servis kenderaan",
      entries: data.vehicles.flatMap(({ id, name }) =>
        data.services
          .filter(({ vehicleId }) => vehicleId === id)
          .map((service) => describeService(name, service))
      ),
    },
    {
      title: "Bil dan belanja",
      entries: paid.map((task) => describePayment(task, whose(task))),
    },
    {
      title: "Jualan perniagaan",
      entries: data.sales.map((sale) =>
        describeSale(
          sale,
          businessName(sale),
          data.customers.find(({ id }) => id === sale.customerId)?.name
        )
      ),
    },
    {
      title: "Pelanggan perniagaan",
      entries: data.customers.map((customer) => ({
        title: customer.name,
        facts: facts([
          ["Telefon", customer.phone && formatPhone(customer.phone)],
          ["Alamat", customer.line],
          ["Poskod", customer.postcode],
          ["Bandar", customer.city],
          ["Negeri", customer.state],
          ["Nota", customer.note],
          ["Perniagaan", businessName(customer)],
        ]),
      })),
    },
    {
      title: "Tugasan",
      entries: data.tasks
        .filter(({ paidOn }) => !paidOn)
        .map((task) => describeTask(task, whose(task))),
    },
    { title: "Acara", entries: data.events.map(describeEvent) },
  ]
}

/** What one business spent and sold in one year, as it happened. */
export function yearSections(
  { tasks, sales }: Pick<OwnData, "tasks" | "sales">,
  business: { id: string; name: string },
  year: string
): DataSection[] {
  const paid = tasks
    .filter(
      ({ businessId, paidOn }) =>
        businessId === business.id && paidOn?.startsWith(`${year}-`)
    )
    .sort((a, b) => a.paidOn!.localeCompare(b.paidOn!))
  const sold = sales
    .filter(
      ({ businessId, soldOn }) =>
        businessId === business.id && soldOn.startsWith(`${year}-`)
    )
    .sort((a, b) => a.soldOn.localeCompare(b.soldOn))
  const spentSen = totalSen(paid)
  const soldTotal = soldSen(sold)
  const result = resultOf(soldTotal, spentSen)
  return [
    {
      title: "Ringkasan",
      entries: [
        {
          title: `${result.label}: ${formatSen(result.sen)}`,
          facts: facts([
            ["Jualan", sen(soldTotal)],
            ["Belanja", soldTotal !== null && formatSen(spentSen)],
            ["Rekod", paid.length + sold.length],
            ...totalsByCategory(paid).map(([category, total]): Fact => [
              categoryLabel(category),
              formatSen(total),
            ]),
          ]),
        },
      ],
    },
    ...(sold.length
      ? [
          { title: "Setiap bulan", table: monthsOf(paid, sold), entries: [] },
          { title: "Jualan", entries: sold.map((sale) => describeSale(sale)) },
        ]
      : []),
    {
      title: "Bil dan belanja",
      entries: paid.map((task) => describePayment(task, business.name)),
    },
  ]
}

/** They add up to the year, so a month without sales is a loss here. */
function monthsOf(paid: OwnTask[], sold: OwnSale[]) {
  const months = new Map<string, { sold: number; spent: number }>()
  const add = (date: string, name: "sold" | "spent", amount: number) => {
    const month = date.slice(0, 7)
    const total = months.get(month) ?? { sold: 0, spent: 0 }
    total[name] += amount
    months.set(month, total)
  }
  paid.forEach((task) => add(task.paidOn!, "spent", task.amountSen ?? 0))
  sold.forEach((sale) => add(sale.soldOn, "sold", sale.amountSen))
  return [
    ["Bulan", "Jualan", "Belanja", "Untung atau rugi"],
    ...[...months]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, { sold, spent }]) => [
        monthTitle(month),
        formatSen(sold),
        formatSen(spent),
        `${sold < spent ? "-" : ""}${formatSen(Math.abs(sold - spent))}`,
      ]),
  ]
}

/** The yearly file goes to others, so it leaves the customer out. */
const describeSale = (
  sale: OwnSale,
  business?: string,
  customer?: string
): DataEntry => ({
  title: saleTitle(sale),
  facts: facts([
    ["Tarikh", day(sale.soldOn)],
    ["Jumlah", sen(sale.amountSen)],
    ["Perniagaan", business],
    ["Pelanggan", customer],
  ]),
})

const describeService = (vehicle: string, service: OwnService): DataEntry => ({
  title: `${vehicle}: ${SERVICE_KIND_LABELS[service.kind]}`,
  facts: facts([
    ["Tarikh", day(service.servicedOn)],
    ["Bacaan meter", km(service.mileageKm)],
    ["Bengkel", service.workshop],
    ["Kos", sen(service.costSen)],
    ["Nota", service.note],
    ["Servis seterusnya", day(service.nextOn)],
    ["Meter seterusnya", km(service.nextMileageKm)],
  ]),
})

const describePayment = (task: OwnTask, whose: string): DataEntry => ({
  title: task.title,
  facts: facts([
    ["Dibayar", day(task.paidOn)],
    ["Jumlah", sen(task.amountSen)],
    ["Jenis", task.category && categoryLabel(task.category)],
    ["Untuk", whose],
    ...(task.items ?? []).map((item): [string, string] => {
      const total = itemSen(item)
      return [
        "Barang",
        `${item.quantity} x ${item.name}${total === null ? "" : `, ${formatSen(total)}`}`,
      ]
    }),
    ...(task.details
      ? describeDetails({ ...task.details } as Parameters<
          typeof describeDetails
        >[0])
      : []),
    ["e-Invois", task.details?.eInvoice && eInvoiceLink(task.details.eInvoice)],
  ]),
  photoId: task.photoId ?? undefined,
})

const describeTask = (task: OwnTask, whose: string): DataEntry => ({
  title: task.title,
  facts: facts([
    ["Tarikh", day(task.dueOn)],
    ["Masa", time(task.dueAt)],
    ["Ulangan", describeRepeat(task)],
    ["Bil", task.isBill && "Ya"],
    ["Anggaran", sen(task.amountSen)],
    ["Jenis", task.category && categoryLabel(task.category)],
    ["Untuk", whose],
    ["Selesai", task.completedAt && formatDate(task.completedAt)],
  ]),
})

const describeEvent = (event: OwnEvent): DataEntry => ({
  title: event.title,
  facts: facts([
    ["Tarikh", day(event.day)],
    ["Masa", time(event.startsAt)],
    ["Hingga", day(event.endsOn)],
    ["Tamat", time(event.endsAt)],
    ["Ulangan", event.repeat && "setiap tahun"],
    ["Tempat", event.place],
    ["Label", event.label && LABELS[event.label].label],
    ["Nota", event.notes],
    ["Untuk", place(event.circle)],
  ]),
})

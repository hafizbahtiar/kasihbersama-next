import { formatDate, formatDay } from "../../../shared/lib/format-date.ts"
import { formatSen } from "../../../shared/lib/format-money.ts"
import { formatTime } from "../../../shared/lib/days.ts"
import { LABELS } from "../../calendar/lib/labels.ts"
import { ROLE_LABELS } from "../../circles/lib/labels.ts"
import { ID_LABELS } from "../../profile/lib/tax-profile.ts"
import { categoryLabel } from "../../tasks/lib/categories.ts"
import { totalsByCategory, totalSen } from "../../tasks/lib/payments.ts"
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
  OwnService,
  OwnTask,
} from "../types/account.ts"

type Fact = [label: string, value: string]
export type DataEntry = { title: string; facts: Fact[]; photoId?: string }
export type DataSection = { title: string; entries: DataEntry[] }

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
  return [
    {
      title: "Akaun dan profil",
      entries: [
        {
          title: data.profile.displayName,
          facts: facts([
            ["E-mel", data.email],
            ["Telefon", data.profile.phone],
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
          ["Telefon", profile.phone],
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
      title: "Tugasan",
      entries: data.tasks
        .filter(({ paidOn }) => !paidOn)
        .map((task) => describeTask(task, whose(task))),
    },
    { title: "Acara", entries: data.events.map(describeEvent) },
  ]
}

/** What was spent on one business in one year, as it happened. */
export function yearSections(
  tasks: OwnTask[],
  business: { id: string; name: string },
  year: string
): DataSection[] {
  const paid = tasks
    .filter(
      ({ businessId, paidOn }) =>
        businessId === business.id && paidOn?.startsWith(`${year}-`)
    )
    .sort((a, b) => a.paidOn!.localeCompare(b.paidOn!))
  return [
    {
      title: "Ringkasan",
      entries: [
        {
          title: `Jumlah belanja: ${formatSen(totalSen(paid))}`,
          facts: [
            ["Rekod", String(paid.length)],
            ...totalsByCategory(paid).map(([category, total]): Fact => [
              categoryLabel(category),
              formatSen(total),
            ]),
          ],
        },
      ],
    },
    {
      title: "Bil dan belanja",
      entries: paid.map((task) => describePayment(task, business.name)),
    },
  ]
}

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

// A made-up family for the videos, as SQL: `node video/promo/family.mjs <session token hash>`.
// Every name, number and amount here is invented, and no brand is named.
import { inMalaysia } from "../../src/shared/lib/format-date.ts"

const now = Date.now()
const day = (n) => inMalaysia(new Date(now + n * 864e5)).day
const quote = (value) =>
  value === null || typeof value === "number"
    ? String(value)
    : `'${value.replaceAll("'", "''")}'`
const add = (table, row) =>
  console.log(
    `INSERT INTO ${table} (${Object.keys(row)}) VALUES (${Object.values(row).map(quote)});`
  )

for (const [id, name] of [
  ["aiman", "Aiman"],
  ["siti", "Siti"],
  ["haziq", "Haziq"],
  ["nurul", "Nurul"],
])
  add("users", {
    id,
    email: `${id}@example.com`,
    display_name: name,
    email_verified_at: now,
    created_at: now,
  })
add("sessions", {
  id: "video",
  user_id: "aiman",
  client: "web",
  expires_at: now + 864e5,
  created_at: now,
})
add("session_tokens", {
  token_hash: process.argv[2],
  session_id: "video",
  kind: "cookie",
  expires_at: now + 864e5,
})

for (const [id, name, color, members] of [
  ["rumah", "Keluarga Kami", "teal", ["aiman", "siti", "haziq", "nurul"]],
  ["kampung", "Adik-beradik", "orange", ["siti", "aiman", "nurul"]],
]) {
  add("circles", { id, name, created_at: now })
  members.forEach((user, at) =>
    add("circle_members", {
      circle_id: id,
      user_id: user,
      role: at === 0 ? "owner" : at === 1 ? "admin" : "caregiver",
      joined_at: now,
      color: user === "aiman" ? color : null,
    })
  )
}

let last = 0
const task = (circle, title, due, row = {}) =>
  add("tasks", {
    id: `t${++last}`,
    circle_id: circle,
    title,
    due_on: due === null ? null : day(due),
    created_by: "aiman",
    created_at: now,
    ...row,
  })
const bill = (title, due, category, sen, row = {}) =>
  task("rumah", title, due, {
    is_bill: 1,
    category,
    amount_sen: sen,
    repeat: "monthly",
    repeat_from: day(due),
    ...row,
  })
bill("Bil elektrik", 0, "electricity", 18640, { assignee_id: "aiman" })
bill("Bil air", 3, "water", 3820, { assignee_id: "siti" })
bill("Internet rumah", 6, "internet", 12900)
task("rumah", "Hantar Nurul ke tuisyen", 1, {
  assignee_id: "aiman",
  due_at: "15:00",
  repeat: "weekly",
  weekdays: String(new Date(day(1)).getUTCDay() || 7),
  repeat_from: day(1),
})
task("rumah", "Beli baju sekolah", 4, { assignee_id: "siti" })
task("rumah", "Ambil kek hari jadi", 2, { due_at: "17:30" })
task("kampung", "Tempah khemah kenduri", 5, { assignee_id: "aiman" })

const paid = (title, on, category, sen, by, row = {}) =>
  task("rumah", title, on, {
    is_bill: 1,
    category,
    amount_sen: sen,
    paid_on: day(on),
    completed_at: now - 1000,
    completed_by: by,
    ...row,
  })
const receipt = (...it) => paid(...it, { is_receipt: 1 })
paid("Sewa rumah", -24, "housing", 120000, "aiman")
paid("Yuran tuisyen", -20, "fees", 15000, "siti")
receipt("Pasar raya", -18, "groceries", 24865, "siti")
receipt("Stesen minyak", -14, "transport", 6000, "aiman")
receipt("Kedai runcit", -11, "groceries", 5730, "haziq")
receipt("Makan malam keluarga", -7, "dining", 9650, "aiman")
receipt("Klinik gigi", -5, "health", 8000, "siti")
receipt("Pasar raya", -3, "groceries", 18240, "siti")
paid("Sewa rumah", -54, "housing", 120000, "aiman")
receipt("Pasar raya", -45, "groceries", 41000, "siti")

const event = (circle, title, from, row = {}) =>
  add("calendar_events", {
    id: `e${++last}`,
    circle_id: circle,
    title,
    day: day(from),
    created_by: "siti",
    created_at: now,
    ...row,
  })
event("rumah", "Hari jadi Nurul", 2, { label: "birthday", repeat: "yearly" })
event("kampung", "Kenduri di kampung", 7, {
  starts_at: "11:00",
  ends_at: "15:00",
  place: "Rumah Tok Wan",
  label: "gathering",
})
event("rumah", "Percutian keluarga", 12, { ends_on: day(14), label: "travel" })
event("rumah", "Buka sekolah", 16, { starts_at: "07:30", label: "school" })
event("kampung", "Mesyuarat adik-beradik", 20, {
  starts_at: "20:30",
  label: "gathering",
})
event("rumah", "Temu janji gigi", 24, {
  starts_at: "10:00",
  label: "health",
})
event("rumah", "Hari kantin", 28, { starts_at: "08:00", label: "school" })
event("rumah", "Latihan bola", -6, { starts_at: "17:00", label: "school" })
event("kampung", "Gotong-royong", -13, {
  starts_at: "09:00",
  label: "gathering",
})
event("rumah", "Hari jadi Haziq", -17, { label: "birthday", repeat: "yearly" })

for (const [id, name, plate, kind, year, color, tax, insurance] of [
  ["kereta", "Kereta keluarga", "KBS 2027", "mpv", 2022, "Putih", 12, 12],
  ["motor", "Motosikal Aiman", "KBS 118", "motorcycle", 2020, "Biru", 140, 140],
])
  add("vehicles", {
    id,
    owner_id: "aiman",
    name,
    plate,
    kind,
    year,
    color,
    fuel: "petrol",
    transmission: kind === "mpv" ? "auto" : "manual",
    road_tax_on: day(tax),
    insurance_on: day(insurance),
    created_at: now,
    numbers_at: now,
  })
for (const [kind, on, km, sen, workshop, next, nextKm] of [
  ["routine", -80, 48200, 28500, "Bengkel Maju", 9, 53200],
  ["tyres", -150, 44100, 92000, "Bengkel Maju", null, null],
  ["battery", -260, 38700, 31000, "Kedai Bateri", null, null],
  ["routine", -270, 38200, 26500, "Bengkel Maju", null, null],
])
  add("vehicle_services", {
    id: `s${++last}`,
    vehicle_id: "kereta",
    kind,
    serviced_on: day(on),
    mileage_km: km,
    workshop,
    cost_sen: sen,
    next_on: next === null ? null : day(next),
    next_mileage_km: nextKm,
    created_at: now,
  })
add("vehicle_shares", {
  circle_id: "rumah",
  vehicle_id: "kereta",
  owner_id: "aiman",
  level: "services",
})

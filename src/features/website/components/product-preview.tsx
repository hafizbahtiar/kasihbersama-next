import { TaskDemo } from "./task-demo"

const ROTA = [
  { day: "Isnin", carer: "Along", hours: "8 pagi hingga 6 petang" },
  { day: "Selasa", carer: "Angah", hours: "8 pagi hingga 6 petang" },
  { day: "Rabu", carer: "Achik", hours: "8 pagi hingga 1 tengah hari" },
  { day: "Khamis", carer: "Along", hours: "8 pagi hingga 6 petang" },
  { day: "Jumaat", carer: "Angah", hours: "2 petang hingga 9 malam" },
]

export function ProductPreview() {
  return (
    <figure className="mt-14 lg:mt-20">
      <div className="grid overflow-hidden rounded-xl border bg-card shadow-sm lg:grid-cols-2">
        <div className="p-5 sm:p-8">
          <h2 className="text-lg font-semibold">Jadual menjaga mak</h2>
          <p className="mt-1 text-sm text-muted-foreground">Setiap minggu</p>
          <ul className="mt-4 divide-y">
            {ROTA.map(({ day, carer, hours }) => (
              <li
                key={day}
                className="grid min-h-14 grid-cols-[5rem_1fr] items-center gap-x-4 py-2 sm:grid-cols-[5rem_5rem_1fr]"
              >
                <span className="text-sm text-muted-foreground">{day}</span>
                <span className="font-medium">{carer}</span>
                <span className="text-sm text-muted-foreground max-sm:col-start-2">
                  {hours}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="border-t p-5 sm:p-8 lg:border-t-0 lg:border-l">
          <TaskDemo />
        </div>
      </div>
      <figcaption className="mt-3 text-sm text-muted-foreground">
        Contoh paparan dengan nama rekaan. Cuba ambil satu tugasan.
      </figcaption>
    </figure>
  )
}

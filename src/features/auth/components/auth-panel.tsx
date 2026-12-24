import { CalendarDaysIcon, ListChecksIcon, UsersRoundIcon } from "lucide-react"

const FEATURES = [
  { icon: ListChecksIcon, text: "Tugasan keluarga, dengan nama dan tarikh" },
  {
    icon: CalendarDaysIcon,
    text: "Giliran setiap minggu dan kalendar bersama",
  },
  { icon: UsersRoundIcon, text: "Hanya ahli yang dijemput boleh melihatnya" },
]

export function AuthPanel() {
  return (
    <aside className="hidden flex-col justify-center bg-primary p-12 text-primary-foreground lg:flex xl:p-16">
      <div className="max-w-md space-y-8">
        <h2 className="font-heading text-3xl leading-tight font-semibold tracking-tight text-balance xl:text-4xl">
          Urus hal keluarga bersama-sama, bukan seorang diri.
        </h2>
        <ul className="space-y-4">
          {FEATURES.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-foreground/10">
                <Icon className="size-5" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  )
}

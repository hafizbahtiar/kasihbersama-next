import { Section } from "./section"

const STEPS = [
  {
    title: "Daftar akaun",
    description:
      "Guna e-mel anda, kemudian sahkan melalui pautan yang dihantar.",
  },
  {
    title: "Cipta circle keluarga",
    description:
      "Circle ialah ruang tertutup untuk satu keluarga. Tambah orang yang dijaga di dalamnya.",
  },
  {
    title: "Jemput ahli",
    description:
      "Pilih peranan setiap orang, kemudian agihkan tugasan pertama.",
  },
]

export function GettingStarted() {
  return (
    <Section id="cara-bermula" title="Cara bermula">
      <ol className="grid gap-8 sm:grid-cols-3">
        {STEPS.map(({ title, description }, index) => (
          <li key={title}>
            <span
              aria-hidden
              className="flex size-8 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
            >
              {index + 1}
            </span>
            <h3 className="mt-4 font-semibold">{title}</h3>
            <p className="mt-1 leading-relaxed text-muted-foreground">
              {description}
            </p>
          </li>
        ))}
      </ol>
    </Section>
  )
}

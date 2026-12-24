import { Section } from "./section"

const FEATURES = [
  {
    title: "Tugasan",
    description:
      "Setiap tugasan ada tarikh dan orang yang membuatnya, jadi jelas siapa yang buat dan bila.",
  },
  {
    title: "Rekod kesihatan",
    description:
      "Ubat dan dosnya, bacaan vital, imunisasi dan kad kecemasan, dalam satu rekod untuk setiap orang yang dijaga.",
  },
  {
    title: "Jadual menjaga",
    description:
      "Susun giliran setiap minggu, dan tinggalkan catatan untuk penjaga seterusnya.",
  },
  {
    title: "Kebenaran ahli",
    description:
      "Anda menentukan siapa yang dijemput, peranan mereka, dan rekod yang boleh mereka buka.",
  },
]

export function FeatureList() {
  return (
    <Section
      id="ciri"
      title="Apa yang boleh diurus"
      intro="Dibina untuk keluarga yang berkongsi tanggungjawab menjaga."
    >
      <dl className="divide-y border-y">
        {FEATURES.map(({ title, description }) => (
          <div
            key={title}
            className="grid gap-x-8 gap-y-1 py-5 sm:grid-cols-[11rem_1fr]"
          >
            <dt className="font-semibold">{title}</dt>
            <dd className="leading-relaxed text-muted-foreground">
              {description}
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  )
}

import { Badge } from "@/shared/components/ui/badge"

import { Section } from "./section"

const FEATURES: {
  title: string
  description: string
  isPlanned?: boolean
}[] = [
  {
    title: "Tugasan",
    description:
      "Untuk seorang atau seluruh keluarga, dengan tarikh dan nama orang yang membuatnya. Boleh berulang setiap minggu, bulan atau tahun, seperti hantar anak ke sekolah atau bayar bil.",
  },
  {
    title: "Senarai",
    description:
      "Barang dapur dengan jumlah, harga dan jumlah belanja, atau apa-apa yang ditanda satu demi satu. Kongsi dengan keluarga, atau simpan untuk diri sendiri.",
  },
  {
    title: "Kenderaan",
    description:
      "Tarikh cukai jalan dan insurans, serta sejarah servis. Milik anda sendiri, dan anda pilih circle yang boleh melihatnya.",
  },
  {
    title: "Kebenaran ahli",
    description: "Anda menentukan siapa yang dijemput dan peranan mereka.",
  },
  {
    title: "Kalendar",
    description:
      "Semua circle anda dalam satu kalendar. Tambah acara untuk diri sendiri, satu circle atau semuanya. Cuti umum negeri anda sudah ada.",
  },
  {
    title: "Rekod kesihatan",
    description: "Ubat, bacaan dan imunisasi setiap orang yang dijaga.",
    isPlanned: true,
  },
]

export function FeatureList() {
  return (
    <Section
      id="ciri"
      title="Apa yang boleh diurus"
      intro="Dibina untuk keluarga yang berkongsi tanggungjawab, besar atau kecil."
    >
      <dl className="divide-y border-y">
        {FEATURES.map(({ title, description, isPlanned }) => (
          <div
            key={title}
            className="grid gap-x-8 gap-y-1 py-5 sm:grid-cols-[11rem_1fr]"
          >
            <dt className="font-semibold">{title}</dt>
            <dd className="leading-relaxed text-muted-foreground">
              {isPlanned ? (
                <Badge variant="secondary" className="mr-2">
                  Belum siap
                </Badge>
              ) : null}
              {description}
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  )
}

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
      "Untuk seorang atau seluruh keluarga, dengan tarikh dan nama orang yang membuatnya. Boleh berulang setiap minggu, bulan atau tahun, seperti hantar anak ke sekolah.",
  },
  {
    title: "Bil dan belanja",
    description:
      "Diingatkan seminggu lebih awal, walaupun belum ada orang yang mengambilnya. Rekod bayaran dan resit, dengan gambar jika mahu, dan lihat jumlah setiap bulan mengikut jenis. AI boleh mengisi borang daripada gambar resit, jika anda mahu. Anda tetap membayar melalui bank sendiri.",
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
    title: "Peringatan",
    description:
      "Loceng dalam aplikasi menunjukkan apa yang lewat, untuk hari ini dan hampir tiba. Peringatan melalui e-mel atau notifikasi telefon belum ada.",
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

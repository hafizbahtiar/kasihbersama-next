import type { ReactNode } from "react"

import { CONTACT_EMAIL } from "@/config/site"
import { TextLink } from "@/shared/components/navigation/text-link"

import { Section } from "./section"

const QUESTIONS: { question: string; answer: ReactNode }[] = [
  {
    question: "Bolehkah saya menggunakannya sekarang?",
    answer:
      "Anda boleh mendaftar akaun, mencipta circle, menjemput keluarga dan berkongsi kalendar, tugasan serta kenderaan sekarang. Rekod kesihatan belum siap.",
  },
  {
    question: "Adakah ini hanya untuk keluarga yang menjaga orang tua?",
    answer:
      "Tidak. Mana-mana keluarga boleh menggunakannya untuk urusan harian. Bil, urusan sekolah, kenderaan dan acara semuanya boleh diurus di sini.",
  },
  {
    question: "Adakah ini alat perubatan?",
    answer:
      "Bukan. Kasih Bersama membantu keluarga mengurus hal bersama. Ia tidak memberi diagnosis atau nasihat perubatan. Dalam kecemasan, hubungi 999.",
  },
  {
    question: "Perlukah setiap ahli keluarga mempunyai akaun?",
    answer:
      "Tidak. Tambah profil untuk anak atau ibu bapa, dan ahli lain boleh mengurus tugasan mereka.",
  },
  {
    question: "Bagaimana saya memadam akaun atau bertanya sesuatu?",
    answer: (
      <>
        Selepas log masuk, buka Keselamatan, bahagian Akaun, untuk memuat turun
        data anda atau memadam akaun. Untuk soalan lain, tulis kepada{" "}
        <TextLink href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</TextLink>.
      </>
    ),
  },
]

export function Faq() {
  return (
    <Section id="soalan" title="Soalan lazim">
      <dl className="space-y-8">
        {QUESTIONS.map(({ question, answer }) => (
          <div key={question}>
            <dt className="font-semibold">{question}</dt>
            <dd className="mt-1 max-w-[65ch] leading-relaxed text-muted-foreground">
              {answer}
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  )
}

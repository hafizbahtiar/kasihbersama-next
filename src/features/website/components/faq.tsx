import type { ReactNode } from "react"

import { CONTACT_EMAIL } from "@/config/site"
import { TextLink } from "@/shared/components/navigation/text-link"

import { Section } from "./section"

const QUESTIONS: { question: string; answer: ReactNode }[] = [
  {
    question: "Bolehkah saya menggunakannya sekarang?",
    answer:
      "Anda boleh mendaftar akaun, mencipta circle, menjemput keluarga dan berkongsi tugasan, giliran menjaga serta kenderaan sekarang. Kalendar dan rekod kesihatan belum siap.",
  },
  {
    question: "Adakah ini hanya untuk keluarga yang menjaga orang tua?",
    answer:
      "Tidak. Mana-mana keluarga boleh menggunakannya untuk urusan harian. Senarai orang dijaga dan giliran menjaga hanya untuk yang memerlukannya.",
  },
  {
    question: "Adakah ini alat perubatan?",
    answer:
      "Bukan. Kasih Bersama membantu keluarga mengurus hal bersama. Ia tidak memberi diagnosis atau nasihat perubatan. Dalam kecemasan, hubungi 999.",
  },
  {
    question: "Perlukah orang yang dijaga mempunyai akaun?",
    answer:
      "Tidak. Ahli keluarga yang menjaga boleh menyimpan rekod bagi pihak mereka.",
  },
  {
    question: "Bagaimana saya memadam akaun atau bertanya sesuatu?",
    answer: (
      <>
        Tulis kepada{" "}
        <TextLink href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</TextLink>{" "}
        dari e-mel akaun anda.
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

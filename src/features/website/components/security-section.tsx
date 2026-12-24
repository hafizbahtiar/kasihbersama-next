import {
  MegaphoneOffIcon,
  LockIcon,
  ShieldCheckIcon,
  UsersRoundIcon,
} from "lucide-react"

import { TextLink } from "@/shared/components/navigation/text-link"

import { Section } from "./section"

// Only what the code or the privacy policy already does. Check both before adding.
const FACTS = [
  {
    icon: UsersRoundIcon,
    title: "Setiap keluarga berasingan",
    description:
      "Rekod terikat pada circle keluarga itu sendiri, dan pangkalan data menolak pautan ke circle lain.",
  },
  {
    icon: LockIcon,
    title: "Kata laluan tidak boleh dibaca",
    description:
      "Kami hanya menyimpan bentuk yang tidak boleh dipulihkan, dan tidak akan memintanya melalui e-mel, telefon atau mesej.",
  },
  {
    icon: ShieldCheckIcon,
    title: "Akaun dilindungi",
    description:
      "E-mel mesti disahkan, dan lima kata laluan salah berturut-turut menyekat cubaan dari rangkaian itu selama 15 minit. Anda juga boleh meminta kod daripada telefon pada setiap log masuk, atau log masuk dengan passkey.",
  },
  {
    icon: MegaphoneOffIcon,
    title: "Data tidak dijual",
    description:
      "Rekod keluarga digunakan untuk menyediakan perkhidmatan ini sahaja.",
  },
]

export function SecuritySection() {
  return (
    <Section
      id="keselamatan"
      title="Privasi dan keselamatan"
      intro="Rekod keluarga ialah perkara peribadi. Ini cara kami menjaganya."
    >
      <div>
        <ul className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {FACTS.map(({ icon: Icon, title, description }) => (
            <li key={title}>
              <Icon
                aria-hidden
                className="size-6 text-primary dark:text-foreground"
                strokeWidth={1.75}
              />
              <h3 className="mt-3 font-semibold">{title}</h3>
              <p className="mt-1 leading-relaxed text-muted-foreground">
                {description}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-10">
          <TextLink href="/privacy">Baca dasar privasi penuh</TextLink>
        </p>
      </div>
    </Section>
  )
}

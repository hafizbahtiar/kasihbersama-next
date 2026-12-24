import type { Metadata } from "next"

import { Faq } from "@/features/website/components/faq"
import { FeatureList } from "@/features/website/components/feature-list"
import { GettingStarted } from "@/features/website/components/getting-started"
import { Hero } from "@/features/website/components/hero"
import { SecuritySection } from "@/features/website/components/security-section"

export const metadata: Metadata = {
  title: { absolute: "Kasih Bersama: urus hal keluarga bersama" },
  description:
    "Aplikasi untuk keluarga berkongsi tugasan dan kalendar, supaya semua tahu siapa buat apa dan bila.",
}

export default function LandingPage() {
  return (
    <main>
      <Hero />
      <FeatureList />
      <GettingStarted />
      <SecuritySection />
      <Faq />
    </main>
  )
}

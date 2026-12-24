import type { Metadata } from "next"

import { PrivacyArticle } from "@/features/website/components/privacy-article"

export const metadata: Metadata = { title: "Dasar privasi" }

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <PrivacyArticle />
    </main>
  )
}

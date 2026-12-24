import type { Metadata } from "next"

import { TermsArticle } from "@/features/website/components/terms-article"

export const metadata: Metadata = { title: "Terma penggunaan" }

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <TermsArticle />
    </main>
  )
}

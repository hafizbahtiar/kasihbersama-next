import { LinkButton } from "@/shared/components/ui/button"

import { ProductPreview } from "./product-preview"

export function Hero() {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-16 pb-16 sm:px-6 lg:pt-24 lg:pb-24">
      <h1 className="max-w-[20ch] text-4xl leading-[1.1] font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl">
        Urus hal keluarga di satu tempat, bersama-sama
      </h1>
      <p className="mt-6 max-w-[58ch] text-lg leading-relaxed text-muted-foreground">
        Bil yang perlu dibayar, urusan yang perlu dibuat, giliran menemani mak.
        Semua ahli tahu siapa buat apa dan bila, dan hanya orang yang anda
        jemput boleh melihatnya.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <LinkButton href="/register" size="xl" className="px-5 text-base">
          Daftar akaun
        </LinkButton>
        <LinkButton
          href="#cara-bermula"
          variant="outline"
          size="xl"
          className="px-5 text-base"
        >
          Lihat cara bermula
        </LinkButton>
      </div>
      <p className="mt-4 text-sm text-muted-foreground">
        Masih dalam pembangunan. Circle keluarga, tugasan, giliran menjaga dan
        kenderaan sudah boleh digunakan. Kalendar dan rekod kesihatan belum
        siap.
      </p>
      <ProductPreview />
    </section>
  )
}

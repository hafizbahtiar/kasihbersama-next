import Link from "next/link"

import { CONTACT_EMAIL } from "@/config/site"

export function TermsArticle() {
  return (
    <article className="space-y-8 leading-7 text-muted-foreground">
      <header className="space-y-2">
        <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground">
          Terma penggunaan
        </h1>
        <p>Kemas kini terakhir: 25 Disember 2026</p>
      </header>

      <p>
        Dengan mendaftar atau menggunakan Kasih Bersama, anda bersetuju dengan
        terma ini. Jika tidak, jangan guna perkhidmatan ini.
      </p>

      <section className="space-y-3">
        <h2 className="font-heading text-xl font-semibold tracking-tight text-foreground">
          Apa ini, dan apa bukan
        </h2>
        <p>
          Kasih Bersama ialah alat untuk keluarga mengurus hal bersama dan hal
          sendiri: tugasan, bil dan belanja, kalendar serta kenderaan.
        </p>
        <p>
          Ia merekod bayaran, bukan membuatnya: anda tetap membayar melalui bank
          atau kedai. Ia juga tidak mengeluarkan e-Invois. Rekod dan kiraannya
          bukan nasihat cukai atau kewangan.
        </p>
        <p>
          Peringatan muncul di dalam aplikasi sahaja, dan bergantung pada tarikh
          yang anda isi. Anda masih bertanggungjawab membayar bil, cukai jalan
          dan insurans pada masanya.
        </p>
        <p>
          Bacaan resit oleh AI boleh silap. Semak setiap jumlah dan butiran
          sebelum menyimpannya.
        </p>
        <p className="text-foreground">
          Ia bukan alat perubatan. Ia tidak mendiagnosis, merawat, atau
          mengganti nasihat kecemasan. Keputusan perubatan kekal dengan klinik
          anda.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-xl font-semibold tracking-tight text-foreground">
          Akaun
        </h2>
        <p>
          Anda mesti berusia 18 tahun ke atas untuk mendaftar. Tiada had umur
          bagi subjek profil jagaan - profil bagi pihak mereka diuruskan oleh
          penjaga yang memegang akaun.
        </p>
        <p>
          Jaga kata laluan anda. Beritahu kami jika akaun dibuka tanpa
          kebenaran. Jangan cuba membuka circle atau akaun yang bukan untuk
          anda, mengganggu perkhidmatan ini, atau menggunakannya untuk menipu
          atau menyusahkan orang lain.
        </p>
        <p>
          Kami boleh menggantung akaun yang melanggar terma ini. Anda dilog
          keluar dan tidak boleh log masuk, tetapi data anda tidak dipadam. Kami
          memberitahu anda melalui e-mel, dan anda boleh menghubungi kami jika
          ia satu kesilapan.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-xl font-semibold tracking-tight text-foreground">
          Data anda
        </h2>
        <p>
          Rekod yang anda masukkan kekal milik anda dan keluarga. Kami
          memprosesnya hanya untuk menyediakan perkhidmatan. Masukkan maklumat
          atau gambar orang lain hanya jika anda berhak berbuat demikian. Ahli
          circle melihat apa yang dikongsi di situ.
        </p>
        <p>
          Jika anda menyimpan butiran pelanggan perniagaan anda, simpan yang
          perlu sahaja, gunakannya untuk urusan perniagaan itu, dan buang
          apabila pelanggan memintanya. Anda bertanggungjawab terhadap butiran
          itu.
        </p>
        <p>
          Pemilik boleh memadam circle pada bila-bila masa. Semua rekod dan
          gambar di dalamnya, termasuk yang ditambah ahli lain, dipadam terus
          dan tidak boleh dipulihkan. Lihat{" "}
          <Link
            href="/privacy"
            className="font-medium text-primary underline underline-offset-4 dark:text-foreground"
          >
            dasar privasi
          </Link>{" "}
          untuk cara memuat turun data atau memadam akaun.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-xl font-semibold tracking-tight text-foreground">
          Undang-undang
        </h2>
        <p>
          Perkhidmatan disediakan seadanya. Terma ini ditadbir oleh
          undang-undang Malaysia. Pertanyaan:{" "}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="font-medium text-primary underline underline-offset-4 dark:text-foreground"
          >
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </section>
    </article>
  )
}

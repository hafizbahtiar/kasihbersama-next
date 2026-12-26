import Link from "next/link"

import { CONTACT_EMAIL } from "@/config/site"
import { READS_A_DAY } from "@/features/tasks/lib/receipt-answer"
import { AI_PROVIDERS } from "@/infrastructure/ai/models"

/** Whichever a super admin may choose. */
const AI_NAMES = Object.values(AI_PROVIDERS)
  .map(({ name }) => name)
  .join(" atau ")

export function PrivacyArticle() {
  return (
    <article className="space-y-8 leading-7 text-muted-foreground">
      <header className="space-y-2">
        <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground">
          Dasar privasi
        </h1>
        <p>Kemas kini terakhir: 25 Disember 2026</p>
      </header>

      <p>
        Kasih Bersama menyimpan rekod keluarga. Dasar ini menerangkan data yang
        kami pegang, siapa yang boleh membacanya, dan bagaimana anda
        mengawalnya.
      </p>

      <section className="space-y-3">
        <h2 className="font-heading text-xl font-semibold tracking-tight text-foreground">
          Apa yang kami simpan
        </h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <span className="text-foreground">Akaun:</span> e-mel, nama paparan,
            dan hash kata laluan (Argon2id), bukan kata laluan itu sendiri.
          </li>
          <li>
            <span className="text-foreground">Log masuk:</span> sesi yang masih
            aktif, dan alamat IP untuk sementara waktu bagi mengehadkan cubaan
            berulang. Jika anda menghidupkan pengesahan dua langkah, kami juga
            menyimpan nama peranti yang anda pilih, kunci aplikasi pengesah yang
            disulitkan, dan hash kod sandaran. Semuanya dipadam apabila anda
            mematikannya. Jika anda menambah passkey, kami menyimpan namanya,
            kunci awamnya, serta bila ia ditambah dan terakhir digunakan. Cap
            jari, wajah dan PIN anda kekal pada peranti anda.
          </li>
          <li>
            <span className="text-foreground">Profil:</span> nombor telefon,
            tarikh lahir dan alamat, jika anda mengisinya. Hanya anda
            melihatnya, kecuali telefon dan tarikh lahir bagi circle yang anda
            pilih. Alamat tidak pernah ditunjukkan kepada circle. Jika anda
            menyimpan maklumat cukai, untuk diri sendiri atau perniagaan, kami
            menyimpan nama, TIN, nombor pengenalan atau SSM, nombor SST, telefon
            dan e-mel itu. TIN dan nombor pengenalan disulitkan. Hanya anda
            melihatnya, dan ia dipadam terus apabila anda memadamnya. Jika anda
            menekan &quot;Semak dengan LHDN&quot;, TIN, jenis dan nombor
            pengenalan itu sahaja dihantar kepada LHDN, dan kami menyimpan
            tarikh ia disahkan sepadan. Gambar profil anda dilihat oleh semua
            ahli circle anda. Ia dikecilkan pada peranti anda dahulu, tanpa
            lokasi yang mungkin tersimpan di dalamnya, dan gambar lama dipadam
            apabila anda menukar atau membuangnya.
          </li>
          <li>
            <span className="text-foreground">Kenderaan:</span> nama, nombor
            plat, jenis, model, warna dan butiran lain yang anda isi, tarikh
            cukai jalan dan insurans, serta rekod servis. Hanya anda melihatnya,
            kecuali circle yang anda pilih. Nombor casis dan enjin tidak pernah
            ditunjukkan kepada circle. Kami membandingkan nombor plat dan casis
            antara akaun. Jika nombor yang sama digunakan untuk kenderaan yang
            berbeza, orang yang merekodkannya dahulu diberitahu, tanpa nama atau
            butiran akaun lain. Jika anda menambah nombor plat yang sudah
            dikongsi dalam circle anda, nama ahli yang mengongsinya dipaparkan.
            Apabila anda memadamnya, semuanya dipadam terus.
          </li>
          <li>
            <span className="text-foreground">Circle keluarga:</span> nama
            circle, ahli dan peranan mereka, e-mel orang yang dijemput, dan
            sejarah siapa menukar apa. Pemilik dan pentadbir circle boleh
            melihat e-mel ahli serta sejarah itu, dan orang yang dijemput
            melihat e-mel penjemputnya. Apabila pemilik memadam circle, semua
            isinya dan gambarnya dipadam terus untuk setiap ahli.
          </li>
          <li>
            <span className="text-foreground">Profil keluarga:</span> nama, dan
            akaun mereka jika mereka ahli circle. Semua ahli circle boleh
            melihatnya. Apabila dibuang, nama itu hilang daripada senarai tetapi
            kekal dalam pangkalan data dan sejarah circle; hubungi kami untuk
            memadamnya terus.
          </li>
          <li>
            <span className="text-foreground">Tugasan:</span> tajuk, tarikh,
            masa, ulangan, untuk siapa, dan siapa yang menambah, membuat dan
            menyelesaikannya. Semua ahli circle boleh melihatnya. Tajuk tugasan
            yang dibuang kekal dalam sejarah circle. Tugasan untuk anda sahaja
            tidak dilihat ahli lain. Ia dipadam terus apabila dibuang, atau
            selepas anda menyelesaikan tugasan lain apabila ia sudah selesai
            lebih 30 hari, kecuali bil.
          </li>
          <li>
            <span className="text-foreground">Bil dan belanja:</span> tugasan
            yang ditanda sebagai bil menyimpan jenis, anggaran, jumlah yang
            dibayar, tarikh bayar dan siapa yang merekodkannya. Resit menyimpan
            jumlah, jenis, tarikh, nama kedai dan senarai barang jika diisi,
            butiran lain jika diisi (nama syarikat, TIN, nombor pendaftaran dan
            SST penjual, nombor resit, masa, cara bayar, cukai, pautan LHDN,
            status permintaan dan masa LHDN mengesahkannya), dan siapa yang
            menambahnya. Resit dan bil tidak dihantar kepada LHDN. Jika anda
            mengimbas kod QR, kamera dan gambar itu dibaca pada peranti anda
            sahaja, dan hanya pautan LHDN disimpan. Maklumat cukai anda disalin
            pada peranti anda; anda sendiri yang memberikannya kepada kedai.
            Semua ahli circle boleh melihatnya bersama gambar resit, dan jumlah
            itu juga ada dalam sejarah circle. Bil dan resit untuk anda sahaja
            tidak dilihat ahli lain, termasuk yang anda tandakan untuk
            perniagaan anda. Jualan perniagaan yang anda rekodkan (jumlah,
            tarikh, nota dan pelanggan jika dipilih) juga hanya untuk anda.
            Pelanggan yang anda simpan (nama, telefon, alamat dan nota) hanya
            anda yang boleh melihatnya, dan tidak dihantar kepada AI atau
            dimasukkan dalam fail tahunan. Membuang pelanggan memadam butirannya
            terus; jualan itu kekal tanpa nama. Gambar dikecilkan pada peranti
            anda dahulu, tanpa lokasi yang mungkin tersimpan di dalamnya. Rekod
            disimpan sehingga dibuang, dan gambarnya dipadam bersamanya. Kami
            tidak meminta butiran bank atau kad anda, jadi tutup butiran seperti
            itu sebelum mengambil gambar.
          </li>
          <li>
            <span className="text-foreground">Acara:</span> nama, tarikh, masa,
            ulangan, tempat, label, nota dan siapa yang menambahnya. Semua ahli
            circle yang anda pilih boleh melihatnya. Nama, tarikh, masa dan
            tempat acara yang dibuang kekal dalam sejarah circle itu, tetapi
            bukan notanya. Acara untuk anda sahaja tidak dilihat ahli lain, dan
            dipadam terus apabila dibuang.
          </li>
          <li>
            <span className="text-foreground">Rekod kesihatan:</span> apabila
            ciri itu dibuka, rekod yang keluarga anda masukkan.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-xl font-semibold tracking-tight text-foreground">
          Siapa yang boleh membaca
        </h2>
        <p>
          Hanya ahli yang dijemput ke circle keluarga anda, mengikut peranan
          mereka. Pentadbir platform tidak mendapat akses kepada isi circle
          melalui peranan itu. Mereka melihat nama, e-mel, status dan tarikh
          daftar setiap akaun, supaya boleh menggantung akaun yang
          disalahgunakan. Kami merekodkan setiap kali mereka melakukannya.
        </p>
        <p>
          Profil dan kenderaan ialah milik anda, bukan milik circle. Anda boleh
          berhenti mengongsinya pada bila-bila masa, dan perkongsian tamat
          dengan sendirinya apabila anda keluar dari circle itu.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-xl font-semibold tracking-tight text-foreground">
          Hak anda
        </h2>
        <p>
          Anda boleh menukar nama, e-mel dan kata laluan anda sendiri di dalam
          aplikasi. Di Keselamatan, bahagian Akaun, anda juga boleh memuat turun
          salinan data anda atau memadam akaun anda. Dalam halaman setiap
          perniagaan anda, ada fail tahunan yang boleh dimuat turun.
        </p>
        <p>
          Memadam akaun memadam terus profil, alamat, maklumat cukai, kenderaan,
          tugasan, acara, belanja, jualan, pelanggan dan gambar yang milik anda
          sahaja, serta circle anda yang tiada ahli lain. Jika circle anda masih
          ada ahli, serahkan atau padamkannya dahulu. Rekod yang anda tambah
          dalam circle lain kekal untuk keluarga itu, tanpa dikaitkan dengan
          akaun anda. Nama atau e-mel anda yang sudah tertulis dalam sejarah
          atau rekod circle itu, seperti &quot;Menjemput&quot;, kekal sebagai
          teks.
        </p>
        <p>
          Kami menyimpan salinan sandaran untuk memulihkan data jika berlaku
          kerosakan. Data yang sudah dipadam boleh kekal dalam salinan itu untuk
          sementara waktu, sehingga salinan itu sendiri dipadam.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-xl font-semibold tracking-tight text-foreground">
          Pihak ketiga
        </h2>
        <p>
          Kami menggunakan Cloudflare (hosting, pangkalan data dan storan
          gambar) dan Resend (penghantaran e-mel). Jika anda menekan &quot;Baca
          resit&quot;, gambar resit itu sahaja dihantar kepada {AI_NAMES}, yang
          menggunakan model AI yang dipilih oleh pentadbir platform untuk
          membacanya. Setiap permintaan melarang gambar itu disimpan di sana
          atau digunakan untuk melatih model. Kami tidak menghantar nama atau
          e-mel anda bersamanya, tetapi apa yang tercetak pada resit itu dapat
          dibaca di sana. Tanpa menekannya, gambar resit tidak dihantar kepada
          AI. Seorang boleh membaca paling banyak {READS_A_DAY} resit sehari.
          Jika anda menekan &quot;Semak dengan LHDN&quot; pada maklumat cukai
          anda, TIN, jenis dan nombor pengenalan itu sahaja dihantar kepada
          Lembaga Hasil Dalam Negeri untuk disahkan. Apabila anda memilih kata
          laluan, kami menyemak dengan Have I Been Pwned sama ada ia pernah
          bocor. Hanya lima aksara pertama hashnya dihantar, tanpa e-mel atau
          nama anda. Kami tidak menjual data peribadi.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-xl font-semibold tracking-tight text-foreground">
          Kanak-kanak dan subjek jagaan
        </h2>
        <p>
          Subjek profil - kanak-kanak atau warga emas - mungkin bukan pemegang
          akaun. Data mereka dimasukkan oleh penjaga, bukan dikumpul terus
          daripada mereka.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-xl font-semibold tracking-tight text-foreground">
          Hubungi
        </h2>
        <p>
          Pertanyaan privasi:{" "}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="font-medium text-primary underline underline-offset-4 dark:text-foreground"
          >
            {CONTACT_EMAIL}
          </a>
          .{" "}
          <Link
            href="/terms"
            className="font-medium text-primary underline underline-offset-4 dark:text-foreground"
          >
            Terma penggunaan
          </Link>
          .
        </p>
      </section>
    </article>
  )
}

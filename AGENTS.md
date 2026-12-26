<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Peraturan UI Kasih Bersama

Peraturan ini mengikat. Kod yang melanggarnya ialah pepijat, bukan gaya.

## 1. Setiap senarai rekod ialah `DataTable`

Mana-mana skrin yang memaparkan senarai rekod - ahli circle, jemputan, peti masuk
pemberitahuan, sesi, peranti - menggunakan `src/shared/components/data-table/data-table.tsx`
(TanStack Table v9 + shadcn), bukan `Item`/`ItemGroup`, bukan `<ul>`, dan bukan
jadual tulis tangan.

```tsx
const helper = createDataTableColumnHelper<Row>()
const columns = helper.columns([
  helper.accessor("name", { header: "Nama" }),
  helper.display({
    id: "action",
    header: () => <span className="flex justify-end">Tindakan</span>,
    enableSorting: false,
    cell: ({ row }) => (
      <TableActions
        about={row.original.name}
        actions={[
          { label: "Sunting", icon: PencilIcon, onPress: ... },
          canRemove && { label: "Buang", icon: Trash2Icon, tone: "danger", onPress: ... },
        ]}
      />
    ),
  }),
])

<DataTable
  columns={columns}
  data={rows}
  getRowId={(row) => row.id}
  detailTitle={(row) => row.name}
  isLoading={...}
  errorMessage={error ? messageForError(error) : undefined}
  onRetry={() => void reload()}
  emptyIcon={<XIcon />}
  emptyTitle="..."
  emptyDescription="..."
/>
```

Sebabnya: keadaan memuat, keadaan ralat, keadaan kosong, carian, tapisan, susunan
dan penomboran sudah ada di dalamnya. Setiap senarai tulis tangan bermakna satu
lagi salinan kelima-lima keadaan itu, dan setiap salinan terlupa sekurang-kurangnya
satu daripadanya.

- Lajur tindakan: `<TableActions about="nama baris" actions={[...]} />`
  (`src/shared/components/data-table/table-actions.tsx`). Setiap tindakan ada `label`, `icon` dan
  `onPress`; ia dilukis sebagai ikon dengan tooltip. Susun yang paling kerap digunakan dahulu: tiga
  dipaparkan, selebihnya masuk menu "Tindakan lain". `TableActionButton` (dengan perkataan) hanya
  untuk satu tindakan yang dijemput oleh sel itu sendiri, seperti "Saya buat".
- Menekan baris membuka rekod itu. Rekod yang ada halaman sendiri: `rowHref`, tanpa butang "Buka".
  Yang tiada halaman: `detailTitle`, dan jadual memaparkan setiap lajur serta tindakannya dalam
  dialog. `onRowOpen` hanya jika butiran itu sudah ada dialog sendiri, seperti kalendar.
- Tapisan lajur perlukan `filterFn: "equalsString"` pada lajur itu.
- **Status ialah lajurnya sendiri**, bukan lencana yang disumbat ke dalam lajur nama.
  Ia ditapis (`filterFn: "equalsString"`) dan dirender dengan `StatusChip` (peraturan 3).
- Butang **Tambah** dan menu **Lajur** datang daripada jadual itu sendiri: hantar
  `onAdd` dan `addLabel`, dan ia muncul sebagai satu `ButtonGroup` di KANAN, sebaris
  dengan medan carian. Jangan bina butang itu sendiri di atas jadual - dua jadual yang
  meletakkannya di dua tempat memaksa pembaca mencari.
  `showColumnToggle={false}` hanya bila setiap lajur wajib dilihat. Lajur `action`
  tidak pernah boleh disembunyikan.
- **Jangan** balut `DataTable` dalam `Card` - ia membawa bekasnya sendiri. Tajuk
  bahagian masuk melalui `toolbarStart`.
- **Jangan** guna `useMemo` untuk lajur. Peraturan lint React Compiler aktif dalam
  repo ini dan menolak memoization manual yang tidak dapat dikekalkan.

Pengecualian: paparan yang BUKAN senarai rekod - kad tetapan, borang, keutamaan
kategori × saluran - kekal sebagai `Card`/`Field`. Grid bulan dan minggu
kalendar juga bukan senarai, termasuk isi satu hari yang dibuka daripadanya; di situ sahaja
butang Tambah berada dalam bar kalendar. Paparan "Senarai" tetap `DataTable`.
Loceng "Peringatan" juga bukan jadual: ia senarai pendek dalam popover.

## 2. Borang dalam dialog guna `ResponsiveDialog`

Setiap borang yang dibuka dari butang - cipta circle, jemput ahli, sunting person,
urus akses - guna `src/shared/components/dialog/responsive-dialog.tsx`. Ia modal berpusat pada desktop
dan sheet bawah pada telefon.

```tsx
<ResponsiveDialog
  isOpen={isOpen}
  onOpenChange={setIsOpen}
  title="Cipta circle"
  description="Anda menjadi pemilik."
  footer={
    <>
      <Button variant="outline" onPress={() => setIsOpen(false)}>
        Batal
      </Button>
      <Button isDisabled={isSaving} onPress={() => void save()}>
        Cipta
      </Button>
    </>
  }
>
  <Field>…</Field>
</ResponsiveDialog>
```

Modal berpusat pada skrin kecil meletakkan borang di bawah papan kekunci dan di atas
ibu jari; sheet tidak. Pilihan itu milik komponen ini, bukan setiap pemanggil - pemanggil
yang kena ingat ialah pemanggil yang akan terlupa.

Dialog yang hanya dipasang semasa dibuka (`{isOpen ? <FormDialog … /> : null}`) dibalut dengan
`DialogPresence` (`src/shared/components/dialog/dialog-presence.tsx`), supaya ia pudar keluar dan
tidak hilang serta-merta.

React Compiler hidup (`reactCompiler` dalam `next.config.ts`) dan mengelakkan halaman di belakang
dialog dilukis semula. Kod yang tidak difahaminya, seperti `try … finally` dalam hook, membatalkannya
senyap-senyap; ESLint (`react-hooks/todo`) menolaknya.

Borang panjang (lebih kurang tujuh medan ke atas) menghantar `sheet`: pada desktop ia menjadi
sheet di sisi kanan setinggi skrin, dengan butang sentiasa kelihatan. Lebarnya boleh diseret,
dan setiap sheet ada `id`, lebar asal, `min` dan `max` sendiri:
`{ id: "vehicle", width: 560, min: 420, max: 960 }`. Medan di dalamnya disusun dengan grid
`auto-fill`, supaya lajur bertambah apabila sheet dilebarkan.

Setiap borang selepas log masuk dilindungi: jika ada isi yang belum disimpan, menutup dialog,
menekan pautan, Back, muat semula atau log keluar bertanya dahulu. `FormDialog` sudah
melakukannya. Borang terus pada halaman guna `useFormGuard` (`src/shared/hooks`): `formRef` pada
`<form>`, dan `markSaved()` selepas disimpan. Pertukaran halaman dalam kod yang boleh membuang
isi borang melalui `leavePage` (`useFormGuards`).

Medan tarikh ialah `DateField` (`src/shared/components/form/date-field.tsx`), bukan
`type="date"`. Medan masa ialah `TimeField` (`time-field.tsx`), bukan `type="time"`.
Medan telefon ialah `PhoneField` (`phone-field.tsx`), bukan `type="tel"`: ia menyusun nombor semasa ditaip. Paparkan nombor dengan
`formatPhone` dan simpan melalui `parsePhone`, yang menyimpan `+60` dan `0` sebagai nombor yang sama.

Pengesahan MUSNAH (padam, buang ahli, tarik balik) tetap `ConfirmDialog`: ia soalan
ya/tidak, bukan borang.

## 3. Satu cip status untuk seluruh app

`StatusChip` (`src/shared/components/feedback/status-chip.tsx`) dengan empat nada, dinamakan mengikut MAKNA
dan bukan warna: `positive` (aktif, dipercayai), `neutral` (dibaca, tamat), `attention`
(menunggu, belum dibaca), `critical` (digantung, ditolak).

Jangan render `Badge` mentah untuk status. Tanpa cip yang dikongsi, "aktif" jadi hijau
dalam satu jadual dan kelabu dalam jadual seterusnya, dan pembaca terpaksa belajar
setiap jadual secara berasingan. `Badge` masih betul untuk label BUKAN status (kiraan,
jenis, tag).

## 4. Dialog tidak boleh jadi anak LANGSUNG `<Tabs>`

`<Tabs>` react-aria membina koleksinya dengan merender anak-anak langsungnya sekali
lagi dalam laluan tersembunyi. Komponen biasa tidak apa-apa - laluan itu tidak
dilukis. Tetapi dialog membuat PORTAL, dan portal terlepas ke `document.body` walaupun
dari laluan tersembunyi itu:

```tsx
// SALAH: dua <div data-slot="dialog-overlay"> dalam body, kedua-duanya ditanda
// `inert` oleh react-aria. Medan borang tidak boleh diklik, klik mendarat pada
// backdrop, dan backdrop yang boleh ditutup menutup dialog.
<Tabs>
  <TabsList>…</TabsList>
  <TabsContent id="a">…</TabsContent>
  <ResponsiveDialog … />
</Tabs>

// BETUL: dialog di luar <Tabs>.
<>
  <Tabs>
    <TabsList>…</TabsList>
    <TabsContent id="a">…</TabsContent>
  </Tabs>
  <ResponsiveDialog … />
</>
```

Dialog yang hidup DI DALAM satu `<TabsContent>` (atau dalam komponen anak di
dalamnya) selamat - ia bukan anak langsung koleksi itu. Yang dilarang ialah anak
langsung `<Tabs>` yang bukan `TabsList`/`TabsContent`.

## 5. Setiap primitif UI datang daripada shadcn

Import daripada `@/shared/components/ui/*` sahaja. Tiada `<button>`, `<input>`, `<table>`,
`<select>`, `<dialog>` HTML mentah dalam kod ciri; tiada pustaka UI kedua. Kalau
primitif belum ada, tambah melalui `npx shadcn@latest add <nama>` dan bukan dengan
menulisnya sendiri.

`<div>`, `<p>`, `<span>`, `<ul>` untuk susun atur dan teks memang dibenarkan - yang
dilarang ialah kawalan interaktif dan bekas yang sudah ada padanan shadcn.

Ikon datang daripada `lucide-react` sahaja, dengan nama berakhir `Icon` (`PlusIcon`, bukan
`Plus`). Tiada set ikon kedua dan tiada `<svg>` ikon tulis tangan; logo dan kod QR bukan ikon.

## 6. Butang kembali ialah `BackButton`

`<BackButton href="<laluan naik>" />` (`src/shared/components/navigation/back-button.tsx`)
pergi ke halaman SEBELUMNYA bila ada sejarah; `href` hanya dipakai bila tab dibuka
terus ke laluan itu. Jangan `LinkButton` ke satu laluan tetap: pengguna yang datang
dari senarai mahu balik ke senarai itu.

## 7. Halaman log masuk hidup dalam `AppShell`

`src/app/(app)/layout.tsx` membalut setiap halaman dengan `AppShell`
(`src/features/shell`): menu sisi, header dengan laluan halaman dan menu akaun, dan kad
kandungan utama.

- Halaman memulangkan kandungannya sahaja. Jangan tambah `<main>`, header, `max-w-*`,
  padding luar atau butang log keluar sendiri: semuanya milik kad itu.
- Halaman satu rekod dengan beberapa bahagian (`/vehicles/<id>`) juga guna `SettingsTabs`. Halaman yang
  hanya satu jadual tidak perlukan tab.
- Halaman tetapan (`/profile`, `/security`, serta "Umum" circle dan Tetapan perniagaan tanpa `SettingsTabs`) dibahagikan kepada tab dengan `SettingsTabs`, dan
  setiap bahagian di dalamnya ialah `SettingsSection` (`src/shared/components/layout`): tajuk di
  kiri, kandungan di kanan. Tab yang dibuka ada dalam alamat (`?tab=<id>`).
- Kad itu yang bergulir, bukan `window`.
- Halaman baharu perlukan dua tempat: `NavLink` dalam `app-sidebar.tsx` dan nama dalam
  `app-breadcrumb.tsx`. Halaman akaun (`/profile`, `/security`) berada dalam `account-menu.tsx` sahaja,
  bukan menu sisi.
- Setiap bahagian circle ada alamat sendiri (`/circles/<id>/<bahagian>`). Bahagian baharu: tambah
  dalam `src/features/circles/lib/sections.ts`, kemudian halaman yang memanggil `openSection()`,
  yang menyemak log masuk, keahlian dan peranan.
- Menu sisi circle mesti kekal pendek (enam pautan). Bahagian baharu menjadi tab pada halaman sedia
  ada dengan `tabOf`; `SectionHeading` melukis tab itu. Pautan baharu hanya jika ia tidak sepadan
  dengan mana-mana halaman.
- Nama circle dalam menu sisi hanya buka/tutup, dan hanya satu circle atau perniagaan terbuka pada satu masa (`useOpenGroup`).
  "Ringkasan" ialah pautan pertama di dalamnya.
- Laluan dalam header menunjukkan halaman itu milik apa (circle, katalog), bukan "Laman utama" di
  depan setiap halaman.
- `/circles/<id>` sendiri ialah ringkasan circle: kad jumlah, kemudian tab. Jadual di situ ialah
  jadual bahagian yang sama dengan `summary`, bukan jadual baharu.
- Nama dan e-mel dalam sel jadual guna `CellText` (satu baris, dipendekkan). Tajuk halaman
  ringkasan memaparkan nama penuh.
- Menu sisi menyenaraikan circle dan perniagaan melalui `NavSection`: tajuk dan butang `+` sentiasa dipaparkan, walaupun belum ada satu pun.
  Ikonnya dipilih daripada `src/shared/lib/icons.ts` (`icon-names.ts` disemak oleh CHECK: ubah bersama) dalam Tetapan masing-masing. Selepas mencipta, menukar nama atau memadam, panggil
  `router.refresh()` (`useQuickAction` sudah melakukannya).
- `/home` ialah halaman harian: tugasan orang itu daripada semua circle, tugasan yang belum ada orang
  dan acara akan datang, sebagai tab. Ia tidak menyenaraikan circle: itu kerja menu sisi, yang juga ada
  butang tambah (`+`). `TasksTable` yang sama dipakai di situ (`view`) dan dalam circle.
- Bil ialah tugasan dengan `isBill`, bukan ciri berasingan: jangan bina tempat kedua untuk "bayar bil". Salinan
  yang selesai ialah rekod bayarannya (`amountSen`, `paidOn`), jadi ia tidak dipadam selepas 30 hari. Bil tanpa
  orang diingatkan kepada semua yang boleh mengambilnya. Wang sentiasa dalam sen (`parseSen`, `formatSen`).
- Resit ialah bil yang terus dibayar (`isReceipt`), dalam jadual yang sama, dan tidak pernah muncul sebagai
  tugasan. "Belanja" (halaman sendiri: Tugasan ialah yang belum dibuat, Belanja ialah
  wang yang sudah keluar; `/spending` untuk diri sendiri) menjumlahkan kedua-duanya. Jenisnya senarai tetap dalam `tasks/lib/categories.ts` dan
  dalam schema: ubah bersama. Gambarnya melalui `ReceiptPhotos.replace()`, yang menyimpannya dalam folder circle atau orang itu dan membuang fail yang tidak
  lagi dipakai oleh mana-mana bayaran.
- Perniagaan sendiri (`business_id` pada `personal_tasks`) ialah maklumat cukai jenis `BRN`; namanya sahaja sudah cukup. Tanda itu
  hanya pada bil dan resit PERIBADI, tidak pernah dalam circle, dan jumlahnya sentiasa berasingan (`spentOn`): setiap perniagaan
  dibuka/tutup dalam menu sisi seperti circle, dengan halaman Ringkasan, Bil, Pelanggan dan Tetapan (`profile/lib/business-pages.ts`), dan setiap halaman
  bermula dengan `openBusiness()`; `/spending` untuk diri sendiri sahaja. Ia peribadi: tiada ahli atau peranan. Jenisnya senarai lain (`BUSINESS_CATEGORIES`), dan CHECK menolak campuran. Perniagaan yang masih ada
  belanja tidak boleh dipadam atau ditukar jenis, kerana wang itu akan bercampur dengan wang sendiri. Jualannya (`src/features/sales`, `business_sales`) ialah satu jumlah,
  bukan setiap pesanan; untung sentiasa "anggaran", dan tanpa jualan hanya belanja ditunjukkan (`resultOf`). "Fail tahunan" (`/my-data?business=&year=`)
  dan "Data saya" memakai `dataPage` yang sama.
- Alamat sentiasa dalam format yang sama: nombor dan jalan, poskod, bandar, negeri (dan namanya, untuk alamat sendiri). Medannya
  `StreetFields` (poskod mengisi bandar dan negeri), semakannya `parseAddress` dan paparannya `formatAddress`: jangan buat satu kotak teks.
- Pelanggan (`src/features/customers`, `business_customers`) milik satu perniagaan, dan jualan boleh menamakan seorang daripadanya (FK komposit
  `(customer_id, business_id)`). Mereka orang luar yang tiada akaun: jangan log, kongsi atau hantar kepada AI, dan "Fail tahunan" tidak
  menyebut mereka. Membuang pelanggan mengekalkan jualannya, tanpa nama.
- Senarai barang (`items`) pilihan, dan jumlah resit itu sendiri yang dikira, bukan jumlah barang.
- Tiga nama yang tidak boleh dicampur: "Maklumat cukai" ialah pengguna sendiri (profil), "Butiran lain" ialah kedai dan cukai pada
  resit (borang), dan "e-Invois" ialah status meminta dan menerimanya (resit yang disimpan sahaja, bukan dalam borang).
- Butiran lain (`details`, `parseDetails`) mengikut medan dan kod rasmi LHDN (`tasks/lib/lhdn-codes.ts`, daripada
  sdk.myinvois.hasil.gov.my): simpan kod itu sendiri, bukan labelnya. Aliran pembeli (`lib/e-invoice.ts`) mengikut garis panduan LHDN yang disebut
  di situ: semak versi terbaharunya sebelum mengubah had masa. Maklumat pembeli
  sendiri atau perniagaannya ada dalam `tax_profiles` (`/profile?tab=einvoice`), dengan TIN dan nombor pengenalan disulitkan
  dalam `sealed`; jangan log, kongsi dengan circle atau hantar kepada AI. Ia dihantar kepada LHDN hanya melalui
  "Semak dengan LHDN" (`getMyInvois()`), dan jawapannya disimpan (`checkedAt`), bukan ditanya semula.

- AI: ciri memanggil `getAiModel("<kegunaan>")` dan hanya mengenali `AiModel`. Pembekal, model
  dan tahap berfikir dipilih oleh super admin di `/system/ai`; senarai yang ditawarkan ada dalam
  `src/infrastructure/ai/models.ts`. Ciri AI baharu: satu entri dalam `AI_USES`, dan ujiannya dalam borang itu.
  Pembekal mesti dilarang menyimpan atau melatih model dengan data (`noStorageHeaders`, wajib). Setiap panggilan ada `maxTokens`. Jawapan AI ialah data yang tidak dipercayai:
  semak setiap nilai, isi borang sahaja dan jangan simpan sendiri. Data orang dihantar hanya apabila mereka
  menekan butang yang menyebut ke mana ia pergi. Setiap panggilan ada had, dan dasar privasi mesti menyebutnya.
- `/calendar` ialah satu-satunya kalendar: semua circle orang itu, kenderaannya dan acaranya sendiri.
  Circle tiada halaman kalendar; `?circle=<id>` menapisnya. Ciri baharu yang ada tarikh ditambah dalam
  `buildCalendar`.
- Loceng "Peringatan" dalam header (`src/features/reminders`) dikira daripada tarikh yang sudah ada
  (`buildReminders`); ia tidak menyimpan apa-apa, dan tiada "tanda dibaca". Nombornya hanya mengira yang
  lewat dan untuk hari ini. Ciri baharu yang ada tarikh akhir ditambah di situ juga. Rekod tanpa halaman
  sendiri dibuka melalui `?open=<id>` (`useOpenFromAddress`).
- Cuti umum (`calendar/lib/public-holidays.ts`) ditaip daripada PDF rasmi Bahagian Kabinet, kerana
  tiada API. Tambah tahun baharu daripada PDF itu sahaja (sekitar Ogos), kemudian kiraan setiap
  negeri dalam `holidays.test.ts`. Tanpa negeri dipilih, semuanya dipaparkan. Perayaan dalam
  `OBSERVED` juga muncul di negeri yang tidak cuti, sebagai hari bekerja.
- Acara untuk beberapa circle ialah satu rekod dalam setiap circle, dan kalendar mencantumkannya selagi
  isinya sama. Acara tahunan (`repeat`) juga satu rekod; `datesOf` mencari tarikh setiap tahun. Acara "Saya sahaja" ada dalam `personal_events`, tanpa circle dan tanpa sejarah.
- Warna dan ikon circle (`circle_members.color`, `icon`) milik setiap orang, seperti susunannya. Ambil melalui
  `colorsOf` (`src/features/circles/lib/colors.ts`), yang memberi warna kepada circle yang belum
  dipilih warnanya.
- Lebar dan buka/tutup disimpan dalam cookie, supaya pelayan melukisnya betul pada kali
  pertama. Panel lain yang boleh diseret guna `useResizable` (`src/shared/hooks`).
- Circle disusun dengan menyeret, dan susunan itu milik setiap orang
  (`circle_members.position`). Senarai lain yang boleh disusun guna `useReorder`.

# Skop produk

Kasih Bersama ialah aplikasi pengurusan keluarga: tugasan, kalendar, kenderaan dan
sebagainya. Menjaga orang ialah satu bahagian, bukan andaian. Ciri baharu tidak boleh
memerlukan `persons` melainkan ciri itu memang tentang orang yang dijaga.

# Struktur kod

Projek ini fullstack dan berdiri sendiri: skrin, peraturan dan pangkalan data semuanya di
sini. Jangan sambung kepada, atau letak kod dalam, projek `kasihbersama-*` yang lain.

- `src/app` hanya laluan. Logik dan skrin hidup dalam `src/features/<nama>`.
- Import sehala: `app` → `features` → `infrastructure` dan `shared`. ESLint menolak
  arah sebaliknya.
- Ciri baharu meniru `src/features/auth`, satu folder bagi setiap tugas (cipta yang
  diperlukan sahaja):
  - `types/` - jenis ciri itu.
  - `repositories/` - `<nama>-repository.ts` (antara muka) dan `d1-<nama>-repository.ts`
    (kelas dengan query Drizzle). Tiada peraturan perniagaan di sini.
  - `services/` - `<nama>-service.ts` (peraturan ciri, tanpa SQL atau cookie) dan
    `index.ts`, satu-satunya fail yang memilih kelas konkrit.
  - `actions/` - server action: panggil service, balas `ActionResult`.
  - `hooks/`, `components/`, dan `lib/` untuk fungsi tulen kecil.
- Panggilan sehala: `components` → `actions` → `services` → `repositories` →
  `infrastructure`. ESLint menolak komponen atau hook yang mengimport `repositories`
  atau `services`.
- Setiap halaman dan action yang perlukan log masuk memanggil `requireUser` sendiri.
  Layout tidak cukup.
- `/login` dan `/register` memanggil `skipIfSignedIn`: sesiapa yang masih log masuk terus ke dalam.
- Sesiapa boleh memanggil server action dengan apa-apa nilai: service mesti menyemak input.
- Setiap `<form>` ada `method="post"`. Tanpanya, borang yang dihantar sebelum JavaScript siap
  dimuat meletakkan isinya, termasuk kata laluan, dalam alamat halaman dan log.
- Dalam borang: `useSubmit` + `unwrap(action(...))`; ralat dipaparkan melalui `messageForError`.
- Kod yang diuji mengimport secara relatif dengan `.ts` (`node --test` tanpa bundler).

# Pangkalan data

- Drizzle + Cloudflare D1. Jadual di `src/infrastructure/database/schema`, migrasi di
  `src/infrastructure/database/migrations`.
- Ubah schema, kemudian `npm run db:generate -- --name <nama>` dan `npm run db:up`.
  Selagi belum di-push ke `main`, gabungkan semuanya dalam `0000_init`. Selepas itu, jangan sunting
  migrasi lama; tambah yang baharu, dengan SQL untuk membatalkannya dalam
  `src/infrastructure/database/rollbacks/<nama sama>.sql` (`npm run db:down`).
- Arahan `db:` biasa sentiasa untuk pangkalan data tempatan. Yang menyentuh pangkalan data
  sebenar berakhir dengan `:remote`. `down`, `reset` dan `restore` tidak ada versi `:remote`.
- Trigger `users_suspended` di hujung `0000_init.sql` ditulis tangan: ia memadam sesi dan pautan e-mel. Menjana semula fail itu
  membuangnya: tampal semula.
- Fail (gambar) hidup dalam bucket R2 `FILES`, melalui `getFileStore()`; pangkalan data hanya menyimpan
  id-nya. Bucket itu tidak pernah awam: route kita (`src/app/avatars`, `src/app/receipts`) menyemak siapa yang meminta.
  Gambar dikecilkan dalam pelayar (`make-jpeg.ts`), service menyemak jenis dan saiznya, setiap gambar
  baharu dapat id baharu, dan fail lama dipadam selepas pangkalan data berubah.
- D1 tiada transaksi interaktif. Tulisan yang mesti berlaku serentak guna `db.batch([...])`.
- Circle ialah tenant. Setiap jadual data keluarga ada `circle_id NOT NULL` dan merujuk
  jadual tenant lain melalui FK komposit `(x_id, circle_id)`. Setiap query menapis `circle_id`.
- Pengecualian: data PERIBADI (`schema/personal.ts`, `personal_events` dan `personal_tasks`: profil, alamat, kenderaan, acara dan tugasan sendiri) milik pengguna, bukan
  circle, jadi ia ada pemilik dan tiada `circle_id`. Circle hanya melihat apa yang dibenarkan
  oleh jadual `*_shares`, yang merujuk keahlian pemilik supaya perkongsian tamat apabila dia
  keluar. Lalai ialah tidak dikongsi, hanya pemilik mengubah, dan ia tidak masuk
  `circle_events`. Halamannya di luar circle (`/profile`, `/vehicles`).
- Nombor plat dan casis unik bagi seorang pemilik, tetapi boleh berulang antara akaun: kami tidak tahu
  siapa yang betul. Percanggahan (`hasConflict`) diberitahu kepada orang yang merekodkannya dahulu
  sahaja, tanpa nama, supaya menaip nombor tidak mendedahkan sama ada ia sudah wujud.
- Pengecualian kedua: data SISTEM (`schema/system.ts`: jenama, model, varian, poskod, tetapan AI), senarai yang
  dipilih oleh semua orang. Tiada `circle_id` dan tiada pemilik. Hanya super admin menambah atau
  mengubahnya (`requireSuperAdmin` dalam service, `openSystemPage` pada halaman). Ia TIDAK PERNAH
  dipadam, hanya dinyahaktifkan (`is_active`), supaya rekod yang merujuknya kekal betul. Data asal
  datang daripada `npm run db:seed:system`, bukan migrasi.
- Pengguna dan circle yang dipadam (`/system/users`, `/system/circles`) bukan senarai sistem. Super admin melihat
  nama, e-mel dan status sahaja, tidak pernah isinya. Peranan pelaku disemak semula dalam SQL (`runsPlatform`).
  Memadam circle terus bergantung pada `ON DELETE CASCADE`: jadual circle yang baharu mesti ada FK itu dan satu
  row dalam `fillCircle` (`accounts.test.ts`), dan fail circle mesti berada dalam folder yang dipadam oleh `eraseCircle`.
- Pemilik yang memadam circle memadamnya TERUS selepas menaip namanya dan mengisi kata laluan (`CircleService.delete`): satu batch menyemak peranan,
  mencatat gambarnya dalam `file_erasures` dan memadam setiap row; kemudian `eraseFiles` memadam gambar itu. `/system/circles` hanya
  untuk circle lama yang ditutup (`deleted_at`) sebelum itu. Menyerahkan circle meminta kata laluan juga, kerana pemilik baharu
  boleh memadamnya. Apa-apa lagi yang tidak boleh dibatalkan untuk orang lain melalui `confirmPerson` (`auth/services`).
- Apa yang super admin buat terhadap orang lain atau AI (`SYSTEM_ACTIONS`) ditulis ke `system_events` dalam batch yang sama
  (`recordSystemEvent`), dengan id sahaja, tanpa nama atau e-mel, dan dikira oleh `limitChanges`. Memadam circle terus: pangkalan data
  dahulu, kerana ia menyemak peranan, kemudian gambarnya; jika gambar gagal, tekan sekali lagi.
- Padam akaun dan "Data saya" ada dalam `src/features/account`. Jadual peribadi baharu mesti `ON DELETE CASCADE` daripada
  `users` dan ditambah dalam `dataSections`; rujukan lain kepada orang (pencipta, pemegang tugasan) dikosongkan dalam
  `erase`. Isi satu row dalam `fill` (`account.test.ts`): ujian itu mencari sisa orang itu dalam setiap jadual.
  Pangkalan data dahulu, dalam satu batch yang menyemak semula semuanya dan mencatat gambar yang perlu dipadam (`file_erasures`),
  kemudian gambarnya. Catatan hanya hilang apabila gambar itu sudah dipadam; yang gagal dicuba lagi oleh pemadaman akaun
  seterusnya dan apabila `/system/users` dibuka (`eraseFiles`).
- Satu log masuk = satu row `sessions`; token (cookie web, access dan refresh telefon) hidup
  dalam `session_tokens` sebagai hash. Refresh token yang datang semula selepas `used_at`
  bermakna dicuri: padam seluruh sesi.
- Langkah kedua (kod aplikasi pengesah) wajib untuk super admin, dan pilihan untuk orang lain
  di `/security`. Selagi sesi masih berhutang langkah itu (`owesSecondStep` dalam
  `live-cookie.ts`), `findSessionUser` tidak mengembalikan orang itu. Seorang
  boleh ada hingga lima aplikasi (`authenticators`) dan satu set `backup_codes`; super admin
  tidak boleh membuang yang terakhir. Setiap perubahan meminta kata laluan dan kod, dan
  diberitahu kepada pemilik melalui e-mel. Cara log masuk baharu (Google, passkey, telefon) mesti melalui
  syarat yang sama, bukan menyemak peranan sendiri.
- Perubahan keselamatan akaun (`/security`) meminta kata laluan sekarang, kod jika langkah kedua
  hidup (`confirmIfOn`), dan memberitahu pemilik (`ownerNotice`). Tiga pengecualian: menukar nama aplikasi pengesah atau passkey tidak meminta atau
  memberitahu apa-apa, kerana ia label sahaja dan menambah peranti sudah dilindungi; menambah passkey tidak bertanya lagi dalam
  10 minit selepas log masuk (`isRecentLogin`, diputuskan oleh pelayan), dan "Log keluar di tempat
  lain" hanya memberitahu pemilik. Menukar kata laluan atau e-mel
  memadam semua pautan e-mel yang belum digunakan. E-mel hanya bertukar selepas pautan dalam peti
  baharu dibuka DAN kata laluan akaun itu diisi.
- Kata laluan di-hash dengan Argon2id (`lib/password.ts`). Jika tetapannya diperkukuh, hash lama
  diganti sendiri pada log masuk seterusnya.
- Rahsia yang perlu dibaca semula disulitkan dengan `getSecretBox()` (`DATA_KEY`).
- Peraturan circle hidup dalam `src/features/circles`: `lib/permissions.ts` menentukan siapa boleh
  buat apa. Setiap perubahan dalam circle, termasuk oleh ciri lain, melalui `recordChange()`, yang
  menulis `circle_events` dahulu dan menyemak semula peranan pelaku (`holds`) dalam SQL. Ciri baharu
  menyemak keahlian melalui `requireMember` (`services/access.ts`), yang juga menolak circle yang
  sudah dipadam. Contohnya `src/features/persons`. Satu perubahan dalam beberapa circle melalui
  `recordChanges()`: semuanya berubah, atau tiada langsung.
- `experimental.useOffline` mesti kekal hidup: tanpanya, `router.refresh()` semasa talian putus menggantikan
  halaman dengan halaman ralat pelayar. Server action yang gagal kerana talian dihantar semula, jadi
  setiap action yang menambah sesuatu menerima id daripada pelayar (`crypto.randomUUID()`, `asNewId` dalam
  service, `saveOnce` dalam repository). Id yang sudah ada bermakna ia sudah disimpan, bukan ralat.
- Ralat dalam `src/app/(app)/layout.tsx` menggantikan setiap halaman. Apa-apa yang dimuat di situ selain
  pengguna dan circle, seperti loceng, menangkap ralatnya sendiri.
- Had penggunaan yang mungkin berbeza mengikut pelan (circle, alamat, perniagaan) ditanya melalui `planOf()`
  (`src/features/plans/lib/plan.ts`) dan dipaparkan pada tab "Penggunaan" di `/profile`. Had disemak
  dalam SQL, supaya beberapa permintaan serentak tidak melepasinya. Sesiapa yang sudah melebihi had
  kekal dengan apa yang ada.
- Passkey (`passkey-service.ts`) menggantikan kata laluan sahaja, bukan langkah kedua. Cabarannya
  disimpan sebagai hash, sekali guna, dan terikat pada orang serta tujuannya. Menetapkan semula kata
  laluan membuang semua passkey. Sesi baharu, dengan apa-apa cara log masuk, dibuat melalui
  `insertSession`. Paling banyak tiga bagi seorang (`MAX_PASSKEYS`).
- Google/Apple dikenali melalui `(provider, subject)`, bukan e-mel. Paut kepada akaun sedia
  ada hanya bila orang itu sudah log masuk, atau e-mel disahkan di kedua-dua pihak.
- `provider_keys` (kunci API luar milik circle) disulitkan, tidak pernah dihantar ke pelayar
  atau log. Skrin hanya memaparkan `hint`.

# Laman web awam

- Tulis hanya apa yang benar sekarang. Tiada testimoni, angka atau logo rekaan. Ciri yang
  belum siap dinyatakan sebagai belum siap.
- `security-section.tsx` dan dasar privasi mesti sepadan dengan kod; ubah bersama.

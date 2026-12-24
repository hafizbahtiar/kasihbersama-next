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
      <TableActions>
        <TableActionButton onPress={...}>Buang</TableActionButton>
      </TableActions>
    ),
  }),
])

<DataTable
  columns={columns}
  data={rows}
  getRowId={(row) => row.id}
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

- Lajur tindakan: `TableActions` + `TableActionButton` (`src/shared/components/data-table/table-actions.tsx`).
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
tidak hilang serta-merta. Keadaan dialog tidak boleh melukis semula halaman yang berat di
belakangnya: asingkan halaman itu dengan `memo`, seperti `CalendarView`.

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
`type="date"`.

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
- Halaman tetapan (`/profile`, `/security`) dibahagikan kepada tab dengan `SettingsTabs`, dan
  setiap bahagian di dalamnya ialah `SettingsSection` (`src/shared/components/layout`): tajuk di
  kiri, kandungan di kanan. Tab yang dibuka ada dalam alamat (`?tab=<id>`).
- Kad itu yang bergulir, bukan `window`.
- Halaman baharu perlukan dua tempat: `NavLink` dalam `app-sidebar.tsx` dan nama dalam
  `app-breadcrumb.tsx`.
- Setiap bahagian circle ialah halaman sendiri (`/circles/<id>/<bahagian>`), bukan tab.
  Bahagian baharu: tambah dalam `src/features/circles/lib/sections.ts` (menu
  sisi memaparkannya tanpa ikon), kemudian halaman yang memanggil `openSection()`, yang menyemak log
  masuk, keahlian dan peranan.
- Nama circle dalam menu sisi hanya buka/tutup; "Ringkasan" ialah pautan pertama di dalamnya.
- `/circles/<id>` sendiri ialah ringkasan circle. Jadual di situ ialah jadual bahagian yang
  sama dengan `summary`, bukan jadual baharu.
- Nama dan e-mel dalam sel jadual guna `CellText` (satu baris, dipendekkan). Tajuk halaman
  ringkasan memaparkan nama penuh.
- Menu sisi menyenaraikan circle. Selepas mencipta, menukar nama atau memadam, panggil
  `router.refresh()` (`useQuickAction` sudah melakukannya).
- `/calendar` mengumpulkan kalendar setiap circle orang itu. Ia dan kalendar circle berkongsi
  `buildCalendar`; ciri baharu yang ada tarikh ditambah di situ sahaja.
- Warna circle (`circle_members.color`) milik setiap orang, seperti susunannya. Ambil melalui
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
- Sesiapa boleh memanggil server action dengan apa-apa nilai: service mesti menyemak input.
- Setiap `<form>` ada `method="post"`. Tanpanya, borang yang dihantar sebelum JavaScript siap
  dimuat meletakkan isinya, termasuk kata laluan, dalam alamat halaman dan log.
- Dalam borang: `useSubmit` + `unwrap(action(...))`; ralat dipaparkan melalui `messageForError`.
- Kod yang diuji mengimport secara relatif dengan `.ts` (`node --test` tanpa bundler).

# Pangkalan data

- Drizzle + Cloudflare D1. Jadual di `src/infrastructure/database/schema`, migrasi di
  `src/infrastructure/database/migrations`.
- Ubah schema, kemudian `npm run db:generate -- --name <nama>` dan `npm run db:up`.
  Selagi belum di-push, gabungkan semuanya dalam `0000_init`. Selepas itu, jangan sunting
  migrasi lama; tambah yang baharu, dengan SQL untuk membatalkannya dalam
  `src/infrastructure/database/rollbacks/<nama sama>.sql` (`npm run db:down`).
- Arahan `db:` biasa sentiasa untuk pangkalan data tempatan. Yang menyentuh pangkalan data
  sebenar berakhir dengan `:remote`. `down`, `reset` dan `restore` tidak ada versi `:remote`.
- Trigger `users_suspended` di hujung `0000_init.sql` ditulis tangan. Menjana semula fail itu
  membuangnya: tampal semula.
- D1 tiada transaksi interaktif. Tulisan yang mesti berlaku serentak guna `db.batch([...])`.
- Circle ialah tenant. Setiap jadual data keluarga ada `circle_id NOT NULL` dan merujuk
  jadual tenant lain melalui FK komposit `(x_id, circle_id)`. Setiap query menapis `circle_id`.
- Pengecualian: data PERIBADI (`schema/personal.ts`: profil, alamat, kenderaan) milik pengguna, bukan
  circle, jadi ia ada pemilik dan tiada `circle_id`. Circle hanya melihat apa yang dibenarkan
  oleh jadual `*_shares`, yang merujuk keahlian pemilik supaya perkongsian tamat apabila dia
  keluar. Lalai ialah tidak dikongsi, hanya pemilik mengubah, dan ia tidak masuk
  `circle_events`. Halamannya di luar circle (`/profile`, `/vehicles`).
- Pengecualian kedua: data SISTEM (`schema/system.ts`: jenama, model, varian, poskod), senarai yang
  dipilih oleh semua orang. Tiada `circle_id` dan tiada pemilik. Hanya super admin menambah atau
  mengubahnya (`requireSuperAdmin` dalam service, `openSystemPage` pada halaman). Ia TIDAK PERNAH
  dipadam, hanya dinyahaktifkan (`is_active`), supaya rekod yang merujuknya kekal betul. Data asal
  datang daripada `npm run db:seed:system`, bukan migrasi.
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
  hidup (`confirmIfOn`), dan memberitahu pemilik (`ownerNotice`). Menukar kata laluan atau e-mel
  memadam semua pautan e-mel yang belum digunakan. E-mel hanya bertukar selepas pautan dalam peti
  baharu dibuka DAN kata laluan akaun itu diisi.
- Kata laluan di-hash dengan Argon2id (`lib/password.ts`). Jika tetapannya diperkukuh, hash lama
  diganti sendiri pada log masuk seterusnya.
- Rahsia yang perlu dibaca semula disulitkan dengan `getSecretBox()` (`DATA_KEY`).
- Peraturan circle hidup dalam `src/features/circles`: `lib/permissions.ts` menentukan siapa boleh
  buat apa. Setiap perubahan dalam circle, termasuk oleh ciri lain, melalui `recordChange()`, yang
  menulis `circle_events` dahulu dan menyemak semula peranan pelaku (`holds`) dalam SQL. Ciri baharu
  menyemak keahlian melalui `requireMember` (`services/access.ts`), yang juga menolak circle yang
  sudah dipadam. Contohnya `src/features/persons`.
- Google/Apple dikenali melalui `(provider, subject)`, bukan e-mel. Paut kepada akaun sedia
  ada hanya bila orang itu sudah log masuk, atau e-mel disahkan di kedua-dua pihak.
- `provider_keys` (kunci API luar milik circle) disulitkan, tidak pernah dihantar ke pelayar
  atau log. Skrin hanya memaparkan `hint`.

# Laman web awam

- Tulis hanya apa yang benar sekarang. Tiada testimoni, angka atau logo rekaan. Ciri yang
  belum siap dinyatakan sebagai belum siap.
- `security-section.tsx` dan dasar privasi mesti sepadan dengan kod; ubah bersama.

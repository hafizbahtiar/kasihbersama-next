# Laporan Scan — Vulnerabilities, Loopholes & Errors

- **Repo:** `kasihbersama-next`
- **Branch:** `rebuild/next-16.5`
- **Tarikh scan:** 24 Dis 2026 (snapshot kod ~00:46)
- **Skop:** `src/` (auth/sesi/passkey, circles & authorization, database schema/repositories/migrations, calendar, vehicles/persons/profile/tasks/shifts/system, website), `scripts/`, config (`next.config.ts`, `wrangler.jsonc`, `open-next.config.ts`, `.env.example`)
- **Static check semasa:** `npm run typecheck` ✅ · `npm run lint` ✅ · `npm test` ✅ 184/184

> **Nota:** repo sedang aktif diedit semasa audit. Ciri **passkey** baru muncul pada 00:41 dan sudah dimasukkan dalam semakan ini; line number berdasarkan snapshot ~00:46. Jalankan semula semakan selepas edit stabilize.

## Semakan semula (25 Dis 2026)

Setiap penemuan di bawah disemak dalam kod. 32 dibetulkan, 12 tidak perlu dibetulkan, 1
ditangguhkan (I1). Teks asal penemuan tidak diubah, jadi nombor baris merujuk kod sebelum pembetulan.

**Verifikasi bebas (25 Dis 2026):** kesemua 31 pembetulan disemak semula dalam kod terkini; 12
`Tidak perlu` diterima dengan justifikasi; 2 ditangguhkan. Branch semasa `development`. Static
check: `npm run typecheck` ✅ · `npm run lint` ✅ · `npm test` ✅ **212/212** (naik dari 184; test
baru untuk lists, avatar, passkey, network, personal task, db script). Residu kecil dan ciri
baharu yang masuk selepas audit dicatat selepas jadual.

| ID | Keputusan | Sebab |
| --- | --- | --- |
| M1 | Dibetulkan | Semua circle ditulis dalam satu batch melalui `recordChanges()`: semuanya, atau tiada langsung. |
| M2 | Dibetulkan | Senarai yang mencampurkan acara peribadi dan circle ditolak; kalendar tidak pernah menghantarnya. |
| M3 | Dibetulkan | Acara yang disebut berkali-kali diubah sekali sahaja. Had 500 perubahan sehari. |
| M4 | Dibetulkan | Super admin tanpa aplikasi pengesah sentiasa berhutang langkah kedua. |
| M5 | Dibetulkan | Setiap langkah selepas kata laluan hanya berlaku jika kata laluan itu benar-benar bertukar. |
| M6 | Dibetulkan | Pautan dipadam hanya jika e-mel benar-benar bertukar. |
| M7 | Dibetulkan | Teks sahaja. Jawapan yang sama untuk setiap e-mel memang disengajakan, supaya akaun orang lain tidak terdedah. |
| M8 | Dibetulkan | Jemputan pemilik lama ditarik balik. |
| M11 | Dibetulkan | Model dibandingkan mengikut nama, dipilih atau ditaip. Medan kosong kekal "tidak pasti", bukan percanggahan. |
| M12 | Dibetulkan | Entri tidak aktif tidak dipautkan kepada kenderaan baharu; kenderaan lama mengekalkan pautannya. |
| M13 | Dibetulkan | Poskod pulangkan `taken`/`saved`/`missing`; katalog semak kewujudan melalui `findRow`. Race unique pada `rename` katalog masih kecil. |
| M14 | Dibetulkan | `secrets.required` dalam `wrangler.jsonc` menghentikan deploy. `DATA_KEY` ada dalam `.env.example`. |
| L1 | Dibetulkan | Pemilik kini diberitahu melalui e-mel. Kata laluan sengaja tidak diminta: ia mesti pantas ketika kecemasan. |
| L2 | Dibetulkan | 30 cubaan setiap 15 minit bagi satu rangkaian. |
| L3 | Dibetulkan | `Secure` mengikut protokol sebenar, dan nama `__Host-kb_session` pada https. |
| L4 | Dibetulkan | Teks dipotong sebelum diproses, jadi susunan had dan semakan tidak lagi penting. |
| L5 | Dibetulkan | Syarat aktif dan disahkan ada dalam `insertSession`. |
| L6 | Dibetulkan | Trigger memadam `email_tokens`, dan pautan tidak berfungsi semasa digantung. |
| L7 | Dibetulkan | Dalam production, tetapan e-mel dibaca daripada Cloudflare sahaja. |
| L10 | Dibetulkan | IPv4 dalam IPv6 dikenali dengan betul. `"unknown"` kekal: Cloudflare sentiasa menghantar alamat. |
| L12 | Dibetulkan | Hash lama kini mengambil masa sekurang-kurangnya sama. |
| L15 | Dibetulkan | Medan yang tiada menjadi kosong. |
| L16 | Dibetulkan | Nilai bukan teks ditolak. |
| L17 | Dibetulkan | `circle_invitations.email` lowercase + CHECK `circle_events.action` ditambah; `from_role`/`to_role` masih tiada CHECK. |
| L18 | Dibetulkan | Tiga index ditambah. |
| L19 | Dibetulkan | Nama peranti unik + `onConflict` di DB; `renewBackupCodes` masih spend-then-replace (race kecil). |
| L20 | Dibetulkan | Teks laman web dan dasar privasi dibetulkan. |
| L21 | Dibetulkan | Kedua-duanya dibetulkan. |
| L22 | Dibetulkan | `global-error.tsx` dan `(app)/error.tsx` ditambah. |
| L25 | Dibetulkan | `listShared` pilih null chassis/engine di SQL; predikat owner/circle dalam repo belum ditambah (service masih semak). |
| I4 | Dibetulkan | Had mula dan tamat diasingkan. |
| M9 | Tidak perlu | Bukan lubang. Cabaran diberi hanya selepas pengesahan, sekali guna, dan terikat pada orang itu (diuji). |
| M10 | Tidak perlu | Satu migrasi `0000_init` ialah keputusan projek; trigger masih di hujungnya. Ujian `db.test.mjs` gagal jika trigger hilang. |
| L8 | Tidak perlu | Tidak boleh berlaku: setiap build Cloudflare berjalan dengan `NODE_ENV=production`. |
| L9 | Tidak perlu | Sama seperti L8. |
| L11 | Tidak perlu | `resets_at` ada index, jadi pembersihan hanya menyentuh row yang tamat, sekali sahaja setiap satu. |
| L13 | Tidak perlu | Disengajakan: milik hari mula; jadual minggu menyambungnya. Residu UI kecil: label/butiran blok sambungan masih guna masa & hari mula. |
| L23 | Tidak perlu | Mesej itu betul: jemputan tamat ketika halaman terbuka, dan hilang apabila dimuat semula. |
| L24 | Tidak perlu | D1 sentiasa menguatkuasakan foreign key, dan ujian meliputi perkongsian yang tamat. |
| I2 | Tidak perlu | Tiada halaman yang dimuat semula secara berkala. Konfigurasi sudah menerangkannya; log ralatnya tidak menjejaskan apa-apa. |
| I3 | Tidak perlu | Folder diperlukan hanya pada migrasi kedua, dan `db:down` memberitahunya. |
| I5 | Tidak perlu | Jika sesi gagal dibuat, passkey itu masih boleh digunakan sekali lagi. |
| I6 | Tidak perlu | Service sudah membuang baris kosong dan menyemak tahun. |
| L14 | Dibetulkan | Salinan yang sama tanpa pencipta kini dicantumkan juga, tanpa lajur baharu. |
| I1 | Ditangguhkan | Perlu keputusan: menyekat skrip sebaris bermakna setiap halaman dibina semula pada setiap lawatan. |

### Residu selepas verifikasi bebas (25 Dis 2026)

- **L13** — Blok sambungan week grid masih papar label masa asal (`20:00 – 01:00` dalam kotak 00:00–01:00) dan `ItemDetails` tunjuk tarikh hari mula (Ahad) bila diklik dari kolum Isnin; day dialog Isnin tak senaraikannya. UI kecil, bukan keselamatan.
- **L17** — `circle_events.from_role`/`to_role` masih tiada CHECK SQL; `action` dan `circle_invitations.email` lowercase sudah ada.
- **L19** — `renewBackupCodes` masih `spendCode()` kemudian `replaceBackupCodes()` (dua concurrent renew → set pertama invalid); `addAnother` boleh habiskan kod jika insert conflict.
- **L25** — Repo kenderaan masih guna `id` sahaja untuk `find`/`update`/`remove`/services/shares; owner/circle check kekal di service.
- **M5** — `changePassword` pulangkan `true` jika credential berubah walaupun update `session_tokens` 0 row (boleh ter-log keluar, bukan keselamatan).
- **M13** — `catalog.rename`/`setActive` masih pre-check + update tanpa `.returning()`; race dua admin boleh lempar unique error mentah.
- **L10** — Fallback `"unknown"` dalam `client-ip.ts` dikekalkan (didokumen).
- **M10** — Trigger `users_suspended` masih di hujung `0000_init.sql`; mitigasi: `scripts/db.test.mjs` assert kewujudannya selepas `db:up`.

**Semakan akhir (25 Dis 2026), 214 test lulus:**

- **Dibetulkan:** L14, dan residu L13 (label serta dialog hari esoknya), L17 (CHECK peranan) dan
  M13 (`rename` diputuskan oleh index unik).
- **Disemak, tidak perlu diubah:** residu M5 (kata laluan memang bertukar, jadi `true` betul), L19
  (perlukan dua kod sah daripada orang yang sama; set terakhir yang sah), L25 (pemilik kenderaan
  tidak pernah bertukar), L10 dan M10 (diterima seperti di atas).
- **Masih terbuka:** hanya **I1** (CSP `'unsafe-inline'`), menunggu keputusan pemilik.

---

## Semakan penuh kedua (25 Dis 2026 — selepas ciri baharu)

**Skop:** semua `src/`, `scripts/`, config, schema/migration. Ciri baharu yang masuk selepas audit
asal: bil/resit, e-Invois/LHDN, tax profile, bacaan resit AI, QR, reminders, avatar/R2, personal
tasks, `/system/users`, `/system/circles`, `push-secrets`, `clean-build`. Ciri `lists` sudah
dibuang.

- **Branch:** `development` (HEAD `3f043ad` + edit aktif: `/system/users`, `/system/circles`, `clean-build`, `push-secrets`)
- **Static check:** `npm run typecheck` ✅ · `npm run lint` ✅ · `npm test` ✅ **293/293**
- **Keputusan:** 0 CRITICAL · 0 HIGH · **6 MEDIUM baharu (M15–M20)** · **24 LOW baharu (L26–L49)** — 28 dibetulkan, 2 diterima (L30, L33).
- **Regresi:** tiada. Semua 31 fix audit asal masih utuh.

| Severity | Baharu | ID |
| --- | --- | --- |
| MEDIUM | 6 | M15–M20 |
| LOW | 24 | L26–L49 |

### M15

**Cache imej resit & avatar `immutable` setahun — revoke akses tak berkesan**

- **Kategori:** potential loophole · **Severity:** MEDIUM · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/app/receipts/[photoId]/route.ts:18`, `src/app/avatars/[avatarId]/route.ts:18`
- **Isu:** `Cache-Control: private, max-age=31536000, immutable`; semakan `read`/`canSee` di pelayan hanya berlaku pada fetch pertama.
- **Kesan:** ahli yang dikeluarkan dari circle, pengguna logout pada browser kongsi, atau gambar yang sudah dipadam masih dilayan dari cache browser hingga setahun tanpa hubungi server.
- **Fix:** `private, no-store` untuk resit (atau `max-age=0, must-revalidate` + ETag); kurangkan/elak `immutable` untuk sumber yang aksesnya boleh ditarik balik.
- **Penyelesaian:** Resit kini `private, no-store`. Gambar profil `private, no-cache` dengan ETag: pelayar bertanya setiap kali, dan akses yang ditarik balik mendapat 404. Ujian: `picture-response.test.ts`.

### M16

**Mutasi task tiada rate limit**

- **Kategori:** potential loophole · **Severity:** MEDIUM · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/features/tasks/services/task-service.ts:138-381` (limiter hanya `add`/`addReceipt` `:113,:291`), `src/features/tasks/services/personal-task-service.ts:49-95`
- **Isu:** `edit`, `complete`, `reopen`, `editPayment`, `removePayment` (dan personal equivalents) tiada limiter. `complete` juga tiada semakan `dueOn <= today`; task berulang boleh di-`complete` berulang kali dengan `seenDueOn` baharu.
- **Kesan:** helper boleh flood `circle_events` (tetingkap 200) dan menolak history lain; `complete` berulang mencipta salinan selesai/rekod bayaran tanpa had, memintas had add 200/hari dan memesongkan jumlah perbelanjaan.
- **Fix:** tambah `task:change:${user.id}` (contoh 500/hari) sebelum parse untuk semua mutasi dalam kedua-dua service; pertimbang tolak `complete` untuk bill bertarikh masa depan.
- **Penyelesaian:** Had `task:change` 500 sehari untuk setiap perubahan, dikira sebelum input dibaca, circle dan peribadi. `complete` untuk tarikh akan datang SENGAJA dibenarkan: bil sering dibayar awal. Ujian: `task-service.test.ts`, `personal-task-service.test.ts`.

### M17

**`listEvents` salah klasifikasi history resit**

- **Kategori:** potential loophole · **Severity:** MEDIUM · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/features/circles/repositories/d1-circle-repository.ts:123-147`, `src/infrastructure/database/schema/circle.ts:141-143`
- **Isu:** `isWork` glob `task_*`, `event_*`, `list_*` (ciri lists sudah dibuang) tetapi tiada `receipt_*`; aksi `receipt_*` masuk `otherEvents` yang dihadkan 200 bersama `role_changed`/`ownership_transferred`/`removed`.
- **Kesan:** aktiviti resit yang banyak boleh menimbus history peranan daripada paparan.
- **Fix:** tambah `receipt_*` dalam `isWork`, buang glob `list_*`.
- **Penyelesaian:** `receipt_*` dikira sebagai kerja, `list_*` dibuang. Ujian: `task-service.test.ts`.

### M18

**Satu authenticator rosak boleh pecahkan login TOTP**

- **Kategori:** error · **Severity:** MEDIUM · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/features/auth/services/second-step-service.ts:294-300`
- **Isu:** `box.open(app.sealedSecret, secretContext(userId))` dalam loop tanpa try/catch.
- **Kesan:** satu row rosak atau `DATA_KEY` lama throw sekali lalu batalkan keseluruhan semakan — 500 walaupun authenticator lain sah.
- **Fix:** try/catch per authenticator, log dan teruskan loop; pulangkan ralat jelas hanya jika tiada satu pun boleh dibuka/disahkan.
- **Penyelesaian:** Setiap aplikasi dibuka sendiri; yang rosak dilog dan dilangkau. Jika tiada satu pun boleh dibuka, orang itu diberitahu supaya guna kod sandaran. Ujian: `second-step-service.test.ts`.

### M19

**`max_tokens` AI hanya dihantar bila reasoning `off` + kiraan health batch**

- **Kategori:** potential loophole · **Severity:** MEDIUM · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/infrastructure/ai/openai-compatible.ts:50`, `src/features/tasks/services/receipt-reader.ts:55`, `src/features/system/services/ai-health.ts:44-78`
- **Isu:** `max_tokens` (resit: 6000, health: 10) dan `temperature` hanya dihantar bila `reasoning === "off"`. Hampir semua model sentiasa berfikir (`models.ts`, `reasoning[0]` = `low`), jadi had output hilang. `checkAiModels` pula menghantar sehingga 5 panggilan berbayar (semua model) bagi satu kredit `ai:check` (100/hari).
- **Kesan:** output runaway dibatasi hanya oleh timeout dan kuota; kos sebenar tidak dikira dengan betul.
- **Fix:** kuatkuasa had output untuk model thinking (atau parameter yang diterima provider); kira had per panggilan model untuk health check.
- **Penyelesaian:** `max_tokens` sentiasa dihantar dan wajib dalam `AiRequest`; model yang berfikir mendapat tambahan 10,000. Disahkan dengan pembekal sebenar: empat model dalam pelan ini mematuhinya semasa berfikir (Gemini perlukan pelan Pro, tidak diuji). `ai:check` dikira bagi setiap model. Ujian: `receipt-reader.test.ts`, `ai-setting.test.ts`.

### M20

**Erase circle padam fail R2 sebelum semakan peranan SQL**

- **Kategori:** potential loophole · **Severity:** MEDIUM · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/features/system/services/deleted-circle-service.ts:24-36`, `src/features/tasks/services/receipt-photos.ts:83-86`, `src/features/system/repositories/d1-deleted-circle-repository.ts:29-41`
- **Isu:** `eraseCircle()` (R2 `deleteAll`) dijalankan sebelum `repository.erase()` yang recheck `runsPlatform` dalam SQL dan padam row. Tiada audit/typed confirmation/rate limit.
- **Kesan:** peranan super admin dicabut di tengah jalan (atau DB gagal) → semua gambar circle hilang tetapi circle masih disenarai; tiada rekod siapa yang memadam.
- **Fix:** lakukan guarded DB delete dahulu (`.returning()`), kemudian padam folder; tulis audit row di luar circle; tambah pengesahan eksplisit.
- **Penyelesaian:** Pangkalan data dahulu, dengan semakan peranan, kemudian gambar. Jika gambar gagal, tekan sekali lagi menyambungnya. Nama circle mesti ditaip, ada had, dan direkodkan dalam `system_events`. Ujian: `accounts.test.ts`.

### L26

**Tax profile decrypt semua ke payload RSC `/profile`**

- **Kategori:** potential loophole · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/app/(app)/profile/page.tsx:29`, `src/features/profile/services/tax-profile-service.ts:40-50`
- **Isu:** `list(user)` decrypt semua `sealed` (TIN + `idNumber`) dan menghantar `TaxProfile[]` penuh ke komponen client untuk semua tab; `idNumber` tidak dipaparkan dalam jadual.
- **Kesan:** plaintext TIN/nombor pengenalan berada dalam payload RSC/browser setiap kali `/profile` dibuka walaupun tab e-Invoice tidak dibuka (risiko pada peranti kongsi/extension).
- **Fix:** hantar versi bertopeng; buka/decrypt nilai penuh atas permintaan (edit/copy) melalui action.
- **Penyelesaian:** Halaman hanya menerima TIN bertopeng; nombor penuh diambil apabila Sunting atau Salin ditekan. Ujian: `tax-profile-service.test.ts`.

### L27

**Decrypt tax profile gagal tetapi `checkedAt` dikekalkan**

- **Kategori:** error · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/features/profile/services/tax-profile-service.ts:85-95,156-164`
- **Isu:** `open()` menelan kegagalan decrypt dan pulangkan kosong; `checkedAt` dikekalkan; `check()` early-return bila `checkedAt` ada. `logError` juga log cause parse.
- **Kesan:** selepas `DATA_KEY` bertukar/row rosak, UI nampak "disemak" dengan nombor kosong dan pengguna tidak boleh semak semula.
- **Fix:** kosongkan/tanda `checkedAt` bila decrypt gagal dan benarkan `check()` berjalan; log mesej tetap tanpa butiran.
- **Penyelesaian:** Tanpa kunci yang betul, `checkedAt` dianggap kosong dan boleh disemak semula selepas diisi. Log tidak lagi membawa punca asal. Ujian: `tax-profile-service.test.ts`.

### L28

**`saveOnce` anggap sebarang conflict `UNIQUE *.id` sebagai berjaya**

- **Kategori:** error · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/infrastructure/database/save-once.ts:5-14`, `src/features/profile/services/tax-profile-service.ts:53-66`, `src/features/tasks/repositories/d1-task-repository.ts:127-151` (juga add person/event/circle)
- **Isu:** `newId` daripada client yang berlanggar dengan row orang lain menyebabkan insert gagal, tetapi `saveOnce` pulangkan `saved = true`; service tidak menyemak row milik user wujud.
- **Kesan:** action melapor berjaya tanpa menulis apa-apa (no-op senyap; oracle kecil untuk UUID). Retry dengan id sendiri tetapi data berbeza juga senyap.
- **Fix:** selepas `saveOnce`, sahkan row milik user dengan id itu wujud; jika tidak, throw `changed`/konflik.
- **Penyelesaian:** `saveOnce` mengesahkan row itu milik orang atau circle yang sama; jika tidak, ralat asal dibaling. Ujian: tugasan, acara dan maklumat cukai.

### L29

**Tax profile join alamat tanpa owner predicate**

- **Kategori:** potential loophole · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/features/profile/repositories/d1-tax-profile-repository.ts:36,89-94`, `src/infrastructure/database/schema/personal.ts:108`
- **Isu:** `list()` left-join `addresses` hanya ikut id; laluan tulis `ownAddress()` selamat, tetapi baris lama/direct SQL boleh memautkan alamat pengguna lain dan `list()` akan memaparkannya.
- **Fix:** tambah `addresses.user_id = taxProfiles.user_id` pada join; kuatkuasa pemilikan di DB (composite key/trigger) jika perlu.
- **Penyelesaian:** Join alamat menyemak pemilik. Ujian: `tax-profile-service.test.ts`.

### L30

**Rename authenticator/passkey tanpa proof & tanpa owner notice**

- **Kategori:** potential loophole · **Severity:** LOW · **Status:** diterima (25 Dis 2026)
- **Fail:** `src/features/auth/actions/second-step-actions.ts:40-44`, `src/features/auth/actions/passkey-actions.ts:54-57`
- **Isu:** hanya `requireUser`; AGENTS menyenaraikan dua pengecualian sahaja (tambah passkey recent-login, log keluar tempat lain).
- **Kesan:** sesi dicuri boleh menamakan semula peranti mangsa (contoh menyamar passkey penyerang) tanpa password/2FA dan tanpa amaran e-mel.
- **Fix:** guna `change(password, …)`/`confirmProof` + `tellOwner`, atau dokumen sebagai pengecualian kosmetik.
- **Sebab diterima:** Diterima. Nama ialah label sahaja. Menambah atau membuang peranti tetap meminta bukti dan memberitahu pemilik, jadi menukar nama tidak memberi akses. Kini didokumenkan sebagai pengecualian ketiga dalam AGENTS.md.

### L31

**Restore akaun unverified hantar e-mel ke alamat belum disahkan**

- **Kategori:** error · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/features/system/services/account-service.ts:53-56`, `src/features/system/repositories/d1-account-repository.ts:77-80`
- **Isu:** akaun unverified yang digantung dipetakan sebagai `"suspended"` (bukan `"unverified"`), jadi laluan restore tidak skip `tell()`.
- **Kesan:** e-mel "Akaun anda dipulihkan" dihantar ke alamat yang tidak pernah disahkan (mungkin milik orang lain).
- **Fix:** dedahkan `emailVerifiedAt`/`isEmailVerified` dan guard `tell()` dalam kedua-dua suspend dan restore.
- **Penyelesaian:** `isEmailVerified` menentukan sama ada e-mel dihantar, untuk gantung dan pulih. Ujian: `accounts.test.ts`.

### L32

**Suspend/erase super admin tiada rate limit/audit/pengesahan**

- **Kategori:** potential loophole · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/features/system/actions/account-actions.ts:9-24`, `src/features/system/services/deleted-circle-service.ts:24-36`, `src/features/system/repositories/d1-deleted-circle-repository.ts:34-46`
- **Isu:** tindakan super admin (suspend akaun, erase circle) tiada had kadar, tiada audit, tiada pengesahan taip nama.
- **Kesan:** sesi super admin dicuri boleh memadam data secara pukal dengan satu klik tanpa jejak.
- **Fix:** tambah typed confirmation untuk erase, audit log, dan rate limit.
- **Penyelesaian:** Had 50 perubahan sehari, rekod `system_events` dalam batch yang sama, dan nama circle mesti ditaip untuk memadamnya. Gantung/pulih kekal dengan satu pengesahan kerana boleh dibatalkan. Belum ada skrin untuk membaca rekod itu. Ujian: `accounts.test.ts`.

### L33

**`reopen`/`editPayment` bill tak simetri dengan `removePayment`**

- **Kategori:** potential loophole · **Severity:** LOW · **Status:** diterima (25 Dis 2026)
- **Fail:** `src/features/tasks/services/task-service.ts:262-280,324-336`
- **Isu:** mana-mana helper boleh `reopen` bill (padam `paidOn`/`completedAt`; hanya dihalang jika ada gambar) dan `editPayment` bill orang lain (`mustManage` hanya untuk `isReceipt`), sedangkan `removePayment`/`remove` guna `mustManage`. Komen `:321` kata "paid bill by anyone who does tasks".
- **Kesan:** caregiver boleh ubah jumlah/tarikh bayaran bill orang lain atau reopen untuk buang bayaran dari jumlah perbelanjaan (tetapi tak boleh padam bill).
- **Fix:** jika tidak disengajakan, guna `mustManage` untuk reopen bill/paid bill; jika ya, dokumen dengan jelas.
- **Sebab diterima:** Disengajakan. Komen dalam `task-service.ts` dan ujian "a payment can be corrected, by those who do tasks" menyatakannya: keluarga saling membantu, dan setiap perubahan direkodkan dengan nama serta jumlah asal.

### L34

**Guard optimistik tidak lengkap (task `isUnchanged` + event `seen`)**

- **Kategori:** potential error · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/features/tasks/repositories/d1-task-repository.ts:231-243`, `src/features/tasks/repositories/d1-personal-task-repository.ts:146-155`, `src/features/calendar/services/event-service.ts:95-135`, `src/features/calendar/repositories/d1-event-repository.ts:109-149`
- **Isu:** `isUnchanged` task tak cover `title`, `personId`, `dueAt`, `repeat`, `weekdays`, `repeatFrom`, `isReceipt`. Event personal abaikan `seen`; event family hanya banding `seen` dalam JS sebelum update tanpa guard SQL.
- **Kesan:** edit serentak boleh saling tindih/scrape; `nextDueOn` dikira dari peraturan ulangan yang basi.
- **Fix:** masukkan semua medan mutable (atau version column) dalam syarat SQL; hantar `seen` ke dalam condition update event.
- **Penyelesaian:** Semua medan yang boleh berubah ada dalam syarat SQL tugasan dan acara. Acara peribadi juga menyemak `seen`. Ujian: `task-service.test.ts`, `personal-task-service.test.ts`, `event-service.test.ts`.

### L35

**Index `paid_on` tiada untuk task/personal task**

- **Kategori:** potential error · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/infrastructure/database/schema/task.ts:166-171,198`, `src/features/tasks/repositories/d1-task-repository.ts:71-79`
- **Isu:** `listPayments`/reminders tapis `(circle_id, paid_on BETWEEN …)` / `(owner_id, paid_on …)` dan order `paid_on`; index hanya pada `completed_at`.
- **Kesan:** full scan semua task circle/owner setiap paparan bayaran; kos D1 naik dengan history resit.
- **Fix:** tambah index `tasks(circle_id, paid_on)` dan `personal_tasks(owner_id, paid_on)`.
- **Penyelesaian:** Index `tasks_paid_idx` dan `personal_tasks_paid_idx` ditambah dalam `0000_init`.

### L36

**Upload resit hanya semak 3 bait JPEG + saiz**

- **Kategori:** potential loophole · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/shared/lib/read-jpeg.ts:8-17`, `src/features/tasks/services/receipt-photos.ts:94-112`
- **Isu:** hanya `FF D8 FF` dan `size <= 2_500_000`; tiada semakan dimensi SOF/piksel; client resize boleh di-bypass dengan memanggil action terus.
- **Kesan:** JPEG "decompression bomb" atau polyglot disimpan verbatim dan dihantar kepada ahli lain; browser viewer decode piksel tanpa had.
- **Fix:** parse SOF dan had piksel (atau re-encode server-side); sahkan struktur JPEG.
- **Penyelesaian:** Struktur JPEG dibaca hingga saiznya; lebih 25 juta piksel ditolak. Ujian: `read-jpeg.test.ts`.

### L37

**`discardUnused` telan kegagalan delete R2**

- **Kategori:** potential loophole · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/features/tasks/services/receipt-photos.ts:66-81`
- **Isu:** kegagalan `files.delete` ditangkap dan hanya di-log; tiada retry/cleanup kecuali `eraseCircle` super admin.
- **Kesan:** fail lama/orphan kekal dalam bucket selamanya.
- **Fix:** rekod untuk retry/cleanup; atau gagal dengan jelas dan log boleh tindakan.
- **Penyelesaian:** Pemadaman R2 dicuba tiga kali. Jika masih gagal, log menyebut kunci fail yang perlu dipadam sendiri; tiada baris gilir automatik. Ujian: `file-store.test.ts`.

### L38

**Rate limit selepas `readJpeg`**

- **Kategori:** potential vulnerable · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/features/tasks/services/receipt-reader.ts:33-51`, `src/features/tasks/services/receipt-photos.ts:94-106`
- **Isu:** `readJpeg` membaca sampai 2.5 MB ke memori sebelum limiter; request tidak sah/terlalu besar tidak menggunakan kuota.
- **Kesan:** pengguna berdaftar boleh habiskan CPU/memori dengan payload berulang tanpa sentuh bucket rate limit.
- **Fix:** semak limiter sebelum `readJpeg` (atau pre-check saiz/header dahulu).
- **Penyelesaian:** Had dikira sebelum gambar dibaca, juga untuk gambar profil. Saiz disemak dahulu tanpa membacanya. Ujian: `task-service.test.ts`.

### L39

**`parseItems` coercion jenis + map sebelum had saiz**

- **Kategori:** potential error · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/features/tasks/lib/receipt-items.ts:21-47`
- **Isu:** `String(raw.name ?? "")` dan `asNumber(raw.quantity) || "1"`; nama objek jadi `"[object Object]"`, kuantiti numerik jadi `1`; seluruh array di-map/filter sebelum cek `MAX_ITEMS`.
- **Fix:** `typeof` ketat untuk setiap medan; hadkan panjang array mentah sebelum map/filter.
- **Penyelesaian:** Setiap medan mesti teks, dan lebih 500 baris ditolak sebelum diproses. Ujian: `task-service.test.ts`.

### L40

**`recordChanges([])` throw `rows[0].id`**

- **Kategori:** error · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/features/circles/repositories/record-change.ts:73-74`
- **Isu:** senarai kosong menyebabkan `TypeError`; kontrak repo patut pulangkan `false` tanpa write.
- **Fix:** `if (!changes.length) return false`.
- **Penyelesaian:** Senarai kosong memulangkan `false`. Ujian: `event-service.test.ts`.

### L41

**`postcode.update` race check-then-update**

- **Kategori:** error · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026) (residu M13)
- **Fail:** `src/features/system/repositories/d1-postcode-repository.ts:47-68`
- **Isu:** `SELECT` semakan konflik kemudian `UPDATE` tanpa transaksi; dua super admin serentak → satu kena unique constraint mentah (`internal`).
- **Fix:** gunakan `UPDATE OR IGNORE … RETURNING` atau tangkap unique → `"taken"`.
- **Penyelesaian:** `UPDATE OR IGNORE`, seperti katalog. Ujian: `system.test.ts`.

### L42

**Reminders dalam root layout terlalu berat**

- **Kategori:** error · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/app/(app)/layout.tsx:18-26,53-55`, `src/features/reminders/services/index.ts:25-42`
- **Isu:** setiap render halaman berdaftar memanggil `list`/`listPayments` penuh untuk setiap circle + personal tasks/events/vehicles/resit (3N+5 query, membawa JSON `details`/`items`, history tak terhad).
- **Kesan:** kos D1 per page load; amplifikasi/DoS murah.
- **Fix:** query sempit khusus reminders (kolum terpilih + julat tarikh) dan/atau state per-user/pengiraan lazy.
- **Penyelesaian:** Loceng membaca tugasan yang belum selesai sahaja, dan resit melalui index baharu (L35). Bilangan query masih mengikut bilangan circle, tetapi pelan mengehadkannya. Layout tidak dimuat semula semasa bertukar halaman. Ujian: `task-service.test.ts`.

### L43

**Bell reminders basi sehingga `visibilitychange` + jam client**

- **Kategori:** error · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/features/reminders/components/reminder-bell.tsx:34,50-56`
- **Isu:** hanya refresh pada `visibilitychange`; halaman terbuka merentas tengah malam kekal basi; banding `Date.now()` client dengan `asOf` server (bergantung jam peranti).
- **Fix:** timer ke sempadan hari Malaysia seterusnya (atau refresh berkala bila visible); jangan guna jam client untuk kestabilan.
- **Penyelesaian:** Loceng dimuat semula apabila hari berakhir di Malaysia, dikira oleh pelayan. Umur diukur dengan jam peranti itu sendiri sahaja. Ujian: `reminders.test.ts`.

### L44

**Privacy tak sebut had panggilan AI & LHDN dalam "Pihak ketiga"**

- **Kategori:** error · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/features/website/components/privacy-article.tsx:165-183`, `AGENTS.md:275`
- **Isu:** AGENTS mewajibkan "Setiap panggilan ada had, dan dasar privasi mesti menyebutnya", tetapi privacy tiada had (resit 20/user+300/hari, LHDN 10/user+50/min, health 100/hari); LHDN disebut dalam bullet profil tetapi tiada dalam senarai "Pihak ketiga".
- **Fix:** tambah had panggilan dan LHDN sebagai pihak ketiga.
- **Penyelesaian:** Dasar privasi menyebut had bacaan AI dan LHDN dalam "Pihak ketiga", serta rekod tindakan pentadbir.

### L45

**`clean-build.mjs` buta symlink & env shell**

- **Kategori:** potential loophole · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `scripts/clean-build.mjs:29-39`
- **Isu:** `Dirent.isFile()` false untuk symlink (tak di-scan/padam); `writeFileSync(copied)` ikut symlink; sekadar scan nilai dari `.env*`/`.dev.vars*` tempatan, bukan env CI/shell.
- **Fix:** guna `lstat`/tolak atau padam symlink; sertakan nama secret dari `process.env` atau fail closed.
- **Penyelesaian:** Pautan simbolik diikuti dan diimbas. Binaan hanya dibuat pada komputer ini, jadi nilai `.env*` tempatan ialah semua kunci yang boleh bocor. Ujian: `clean-build.test.mjs`.

### L46

**`seed-superadmin` hantar SQL (termasuk hash Argon2) melalui `--command` argv**

- **Kategori:** potential vulnerable · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `scripts/seed-superadmin.mjs:33-45,73-77`
- **Isu:** SQL dihantar sebagai argumen `--command` — kelihatan dalam `ps` pengguna tempatan lain; semakan e-mel hanya `includes("@")`.
- **Fix:** tulis SQL ke fail sementara `0600` dan guna `--file` (atau stdin); validasi e-mel/nama seperti app.
- **Penyelesaian:** SQL dihantar melalui fail sementara yang hanya boleh dibaca pengguna ini, kemudian dipadam. Ujian: `seed-superadmin.test.mjs`.

### L47

**`MYINVOIS_API_URL` tiada dalam push-secrets/wrangler vars**

- **Kategori:** error · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/infrastructure/lhdn/index.ts:19-34`, `scripts/push-secrets.mjs:9-14`, `.env.example:20`, `wrangler.jsonc`
- **Isu:** production baca `MYINVOIS_API_URL` dari Cloudflare env, tetapi ia tiada dalam allow-list `push-secrets` atau `vars`; nilai sandbox dalam `.env` tidak sampai ke Worker.
- **Kesan:** sandbox keys di production akan memanggil endpoint LHDN production (default).
- **Fix:** tambah `MYINVOIS_API_URL` ke allow-list/vars (atau check-deploy beri amaran).
- **Penyelesaian:** `MYINVOIS_API_URL` sebenar kini dalam `vars` wrangler. Jika `.env` menunjuk ke sandbox, kuncinya tidak dihantar ke laman sebenar. Ujian: `push-secrets.test.mjs`.

### L48

**ZDR AI tidak dikuatkuasa secara struktur; nama penerima hard-coded**

- **Kategori:** potential loophole · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/infrastructure/ai/index.ts:13-31`, `src/infrastructure/ai/models.ts:20-23`, `src/features/website/components/privacy-article.tsx:170-171`, `src/features/tasks/components/receipt-form.tsx`
- **Isu:** komen "index.ts insists on ZDR" tetapi `PROVIDERS` hanya map kilang; provider baharu boleh lupa header `x-cmd-zdr`. Teks consent/privacy hard-code "CommandCode" walaupun provider/model datang dari `ai_settings`.
- **Kesan:** provider baharu mungkin menyimpan/melatih data; mesej persetujuan menamakan penerima salah.
- **Fix:** wajibkan kontrak `noStore`/header dalam provider; ambil nama penerima dari konfigurasi.
- **Penyelesaian:** `noStorageHeaders` wajib bagi setiap pembekal. Nama pembekal dalam borang dan dasar privasi datang daripada tetapan.

### L49

**`ai_settings` tiada CHECK/audit**

- **Kategori:** potential error · **Severity:** LOW · **Status:** dibetulkan (25 Dis 2026)
- **Fail:** `src/infrastructure/database/schema/system.ts:120-126`
- **Isu:** tiada CHECK untuk `is_active`/`provider`/`model`/`reasoning`; tiada `updated_at`/audit. Code re-validate masa baca/tulis, jadi write semasa selamat.
- **Fix:** tambah CHECK dan lajur audit.
- **Penyelesaian:** CHECK untuk setiap kolum, dan setiap perubahan direkodkan dalam `system_events`. Ujian: `ai-setting.test.ts`.

**Disahkan OK (semakan kedua):** 293 test lulus; tiada regresi fix lama; semua actions guna
`requireUser`; page guna `requireUser`/`openSection`/`openSystemPage`; tenant/owner scoping dan
`holds`/`runsPlatform` dalam SQL; tax profile AES-GCM AAD + `ownAddress` + had 5; AI key env sahaja,
hanya gambar + prompt tetap bila butang ditekan, jawapan divalidasi field-by-field; tiada SSRF
(LHDN/AI/QR host tetap); wang integer sen + CHECK; SQL parameterized; `push-secrets` guna stdin JSON;
photo/avatar routes semak sesi + pemilikan; email escape + redirect selamat; tiada sink XSS baharu.
Ciri `account` (`/my-data`, padam akaun, `/system/users`, `/system/circles`) turut disemak: route
semak sesi + `sec-fetch-site` + had 5/jam, eksport HTML escape + CSP `default-src 'none'`, padam
akaun perlu password + 2FA + SQL guard `mayGo`, audit `system_events`.

**Verifikasi semula (25 Dis 2026):** kesemua 28 pembetulan disahkan dalam kod; L30/L33 diterima;
`npm test` 293/293.

**Residu padam akaun, dibetulkan (25 Dis 2026):** gambar dahulunya dipadam sebelum semakan SQL terakhir, jadi peranan
atau pemilikan yang berubah serentak boleh meninggalkan akaun tanpa gambar dan circle sendiri tertutup. Kini pangkalan
data dahulu, dalam satu batch yang sama-sama berjaya atau tiada langsung, bersama catatan gambar yang perlu dipadam
(`file_erasures`: jenis dan id sahaja, tanpa nama). Kegagalan R2, atau terhenti selepas batch itu, tidak menghilangkan
catatan dan dicuba lagi. Ujian dalam `account.test.ts` meliputi peranan super admin, pemilikan dan ahli baharu pada saat
akhir, kegagalan R2, serta terhenti selepas pangkalan data.

---

## Ringkasan

| Severity | Jumlah |
| --- | --- |
| CRITICAL | 0 |
| HIGH | 0 |
| MEDIUM | 14 |
| LOW | 25 |
| INFO | 6 |

> Jadual ini untuk audit asal. **Semakan penuh kedua (di atas)** menambah **6 MEDIUM (M15–M20)** + **24 LOW (L26–L49)** baharu untuk ciri yang masuk kemudian.

**Penilaian keseluruhan:** tiada kelemahan CRITICAL/HIGH yang boleh dieksploit terus. Asas keselamatan kukuh — tenant scoping, `recordChange()` + `holds()`, composite FK, Argon2id, token hashing, AES-GCM secret box, dan WebAuthn verification semuanya dilaksanakan dengan betul. Isu utama tertumpu pada:

1. Integriti data bila satu event ditulis ke beberapa circle (partial apply, duplicate refs, tiada rate limit).
2. Side-effect batch auth (`changePassword`, `changeEmail`) yang berjalan walaupun guard gagal.
3. Edge case second-step/superadmin dan passkey `finishAdding`.
4. Guard skema/operasi yang lemah (trigger hanya dalam migration, `hasConflict` NULL-unsafe, catalog tidak aktif masih resolve).

**Kategori:** `vulnerable` · `potential vulnerable` · `loophole` · `potential loophole` · `error` · `potential error`

---

## MEDIUM

## M1

**Multi-circle event writes tak atomik (partial apply)**

- **Kategori:** error · **Severity:** MEDIUM
- **Fail:** `src/features/calendar/services/event-service.ts:62-133` (comment shortcut `:59-61`), `src/features/calendar/repositories/d1-event-repository.ts:60-108`, `src/features/circles/repositories/record-change.ts:48-67`
- **Isu:** `add`, `edit`, dan `remove` loop setiap circle dan panggil `recordChange()` (satu `db.batch`) secara berasingan. Kalau circle ke-2 gagal — role hilang antara `find()` dan write, circle dipadam, atau DB error — circle yang lebih awal sudah commit.
- **Kesan:** event "sama" jadi divergen antara circle; caller menerima ralat tetapi sebahagian circle sudah berubah. Untuk `remove`, salinan dalam circle kemudian kekal.
- **Fix:** satu operasi repository/service yang bina satu `db.batch` mengandungi semua write + `circle_events` untuk semua circle, setiap satu dengan guard `holds()` sendiri. D1 tiada interactive transaction, jadi batch tunggal ialah all-or-nothing.

## M2

**Personal refs (`circleId: null`) tak divalidasi dalam `find()`**

- **Kategori:** error · **Severity:** MEDIUM
- **Fail:** `src/features/calendar/services/event-service.ts:136-157` (terutama `:145-148`)
- **Isu:** Untuk `circleId === null`, `find()` terus pulangkan `{ actor: undefined, event: undefined, eventId }` tanpa semak event wujud atau milik user. Ownership hanya disemak semasa loop mutation melalui `personal.update()` / `personal.remove()`.
- **Kesan:** `editEventAction([{ circleId: c, eventId: <real> }, { circleId: null, eventId: "missing" }], input)` update event circle dahulu, kemudian gagal → caller nampak `circle.changed` tetapi event circle sudah berubah. Sama untuk `remove`.
- **Fix:** tambah `find(ownerId, id): Promise<FamilyEvent | undefined>` pada `PersonalEventRepository` (owner-scoped) dan wajibkan ia dalam `find()` sebelum sebarang write.

## M3

**Duplicate ids tak dedupe + `edit`/`remove` tiada rate limit**

- **Kategori:** potential loophole · **Severity:** MEDIUM
- **Fail:** `src/features/calendar/services/event-service.ts:161-166` (`asList`), `:84-113` (`edit`), `:116-133` (`remove`), `:69-74` (limiter hanya pada `add`)
- **Isu:** `find()` menerima `ids[]` (sehingga 50) tanpa collapse duplicate. `edit` loop setiap ref dan tulis update + `event_updated` untuk setiap satu. `remove` dengan ref duplicate: delete pertama berjaya, duplicate kedua gagal `canChange` → `mustApply` throw selepas event sudah dipadam.
- **Kesan:** ahli biasa (bukan viewer) boleh flood `circle_events` dengan 50 baris per call dan menolak history lain keluar dari tetingkap 200 baris; multi-circle delete nampak gagal tetapi sebahagian sudah dipadam.
- **Fix:** canonicalise/dedupe refs dalam `find()` (atau tolak jika duplicate); tambah limiter untuk `edit` dan `remove`.

## M4

**Superadmin / second-step loophole bila `secondStepAt` sudah set**

- **Kategori:** loophole · **Severity:** MEDIUM
- **Fail:** `src/features/auth/repositories/live-cookie.ts:31-34`, `src/features/auth/services/second-step-service.ts:107-111`
- **Isu:** `owesSecondStep = isNull(sessions.secondStepAt) AND (platformRole IS NOT NULL OR hasAuthenticator)`. Sesi yang pernah lulus second step (`secondStepAt` non-null) tidak pernah disemak semula walaupun semua authenticator dibuang atau role dinaikkan. `confirmIfOn()` pula hanya semak `listAuthenticators(userId).length`.
- **Kesan:** laluan: user hidupkan 2FA → login lulus → buang authenticator terakhir (dibenarkan untuk bukan super admin) → dinaikkan jadi super admin melalui `db:seed:superadmin`/SQL atau recovery support yang padam authenticators → sesi menjadi super admin penuh dan perubahan `/security` tidak meminta kod, walaupun tiada authenticator.
- **Fix:** `owesSecondStep` juga wajib true bila `platformRole IS NOT NULL AND NOT hasAuthenticator`; `confirmIfOn` semak `platformRole` juga (atau jadikan ia terima `AuthUser`). Pastikan grant role / buang authenticator last membersihkan `secondStepAt` / sesi.

## M5

**`changePassword` batch jalankan side-effect walaupun credential update gagal**

- **Kategori:** error · **Severity:** MEDIUM
- **Fail:** `src/features/auth/repositories/d1-auth-repository.ts:240-268` (`otherSessions` `:149-160`), `src/features/auth/services/auth-service.ts:209-247`
- **Isu:** Hanya statement 1 (`UPDATE user_credentials ... WHERE password_hash = oldHash`) ada guard. Statement 2–4 (`DELETE sessions`, `DELETE email_tokens`, `UPDATE session_tokens SET token_hash = newHash`) berjalan tanpa syarat. Dalam race dua `changePassword` serentak, yang kalah: update 0 baris, tetapi tetap padam semua sesi lain, padam semua email link, dan rotate token hash kepada nilai yang tidak dikembalikan (servis throw `auth.credentials.invalid`).
- **Kesan:** "kata laluan salah" dilaporkan sambil melog keluar sesi yang berjaya dan memadam link reset/verify yang sah.
- **Fix:** condition setiap statement pada hasil yang sama (contoh `exists (select 1 from user_credentials where user_id = ? and password_hash = newHash)`), dan pulangkan `true` hanya bila kedua-dua update credential & token berjaya.

## M6

**`changeEmail` padam semua email links walaupun update email gagal**

- **Kategori:** error · **Severity:** MEDIUM
- **Fail:** `src/features/auth/repositories/d1-auth-repository.ts:216-238`, `src/features/auth/services/auth-service.ts:253-285`
- **Isu:** `deleteLinks(owner)` unconditional dalam batch yang sama. Kalau `UPDATE users` tidak sepadan (email baru jadi taken / akaun suspended), semua `email_tokens` user tetap dipadam.
- **Kesan:** kegagalan confirm email menamatkan link tidak berkaitan (reset password, verify email lain) secara senyap.
- **Fix:** condition `deleteLinks` pada update berjaya (contoh `exists (select 1 from users u where u.id = owner... and u.email = newEmail)`).

## M7

**`changeEmail` beri mesej palsu bila e-mel baharu sudah ada akaun**

- **Kategori:** error · **Severity:** MEDIUM
- **Fail:** `src/features/auth/services/auth-service.ts:265-285`, `src/features/auth/components/email-settings.tsx:38-40,51-60`
- **Isu:** Bila `findAccount(newEmail)` jumpa akaun lain, hanya e-mel "sudah ada akaun" dihantar ke alamat itu, tiada link dihantar. Tetapi `changeEmail` masih pulangkan `newEmail`, dan UI memaparkan "Buka e-mel yang kami hantar ke X dan tekan pautannya dalam masa 1 jam." Kod 2FA + kuota rate-limit pun sudah digunakan.
- **Kesan:** user yang target address itu miliknya sendiri diberitahu untuk buka link yang tidak wujud.
- **Fix:** pulangkan status neutral/eksplisit (contoh "jika alamat boleh digunakan, pautan telah dihantar") atau bezakan status `sent`/`taken` tanpa mendedahkan kewujudan akaun kepada pihak yang menyerang.

## M8

**`transferOwnership` tinggalkan jemputan yang dicipta oleh owner lama**

- **Kategori:** loophole · **Severity:** MEDIUM
- **Fail:** `src/features/circles/repositories/d1-circle-repository.ts:413-431` vs `withdrawInvitationsBy` `:467-478`; `src/features/circles/services/circle-service.ts:128-180,252-263`
- **Isu:** `changeRole` (`:375`) dan `dropMember` (`:498`) panggil `withdrawInvitationsBy(target, recorded)`, tetapi `transferOwnership` tidak. Owner lama (jadi admin) boleh invite accomplice sebagai admin sebelum serah; jemputan itu kekal sah selepas handover. Owner baru boleh revoke secara manual, tetapi ia tetap "open door" yang terlepas.
- **Kesan:** pelantikan admin yang dibuat oleh bekas owner masih boleh diterima walaupun owner lama sudah turun pangkat. Melanggar invariant kod sendiri di `:467` ("Someone who loses their role must not leave open doors behind").
- **Fix:** tambah `this.withdrawInvitationsBy(owner, recorded)` dalam senarai apply `transferOwnership` (dan nilai semula jemputan owner lama yang berkaitan).

## M9

**Passkey `finishAdding` tidak meminta proof (password + 2FA)**

- **Kategori:** potential loophole · **Severity:** MEDIUM
- **Fail:** `src/features/auth/actions/passkey-actions.ts:36-44`, `src/features/auth/services/passkey-service.ts:78-114`
- **Isu:** `startAddingPasskeyAction` guna `withProof` (password + `confirmIfOn`), tetapi `finishAddingPasskeyAction` hanya `requireUser`. Keselamatan bergantung sepenuhnya pada challenge `passkey_register` (5 minit, single-use) yang dicipta oleh `startAdding`.
- **Kesan:** dalam tetingkap 5 minit selepas owner mulakan penambahan passkey, mana-mana pelaku yang mempunyai akses sesi/response boleh menghabiskan registration dengan authenticator sendiri (jika dia dapat nilai challenge). Ini melemahkan sempadan proof yang sengaja diletakkan pada `start`.
- **Fix:** panggil `withProof` juga pada `finishAdding` (atau ikat challenge pada nonce server-side/secret yang tidak dihantar ke client).

## M10

**Trigger `users_suspended` hanya wujud dalam `0000_init.sql` yang dijana**

- **Kategori:** potential loophole · **Severity:** MEDIUM
- **Fail:** `src/infrastructure/database/migrations/0000_init.sql:474-478`; `migrations/meta/0000_snapshot.json` (tiada trigger); `AGENTS.md:306-307`
- **Isu:** Trigger ditulis tangan di hujung migration yang dijana Drizzle. `npm run db:generate -- --name ...` untuk regenerate `0000_init` (workflow yang didokumen sebelum deploy pertama) atau rebuild table akan membuang trigger.
- **Kesan:** tanpa trigger, suspend hanya menghalang akses melalui `users.status = 'active'` dalam `liveCookie`; selepas suspension dinaikkan semula, sesi lama (≤30 hari) hidup semula, melanggar invariant "lifting it revives none".
- **Fix:** jadikan trigger migration berasingan yang tidak ditulis semula oleh drizzle-kit, dan assert kewujudannya dalam `check-deploy`/CI/test.

## M11

**`hasConflict` guna `< >` NULL-unsafe — percanggahan terlepas**

- **Kategori:** error · **Severity:** MEDIUM
- **Fail:** `src/features/vehicles/repositories/d1-vehicle-repository.ts:121-141` (terutama `:133-135`, `:138`)
- **Isu:** `other.model_id <> mine.model_id` dan `brand(other) <> brand(mine)` menghasilkan NULL bila mana-mana sisi NULL. `other.chassis_number <> mine.chassis_number` juga NULL bila salah satu chassis NULL. Model free-text tidak dibanding langsung.
- **Kesan:** kenderaan dengan plat sama tetapi satu ada `model_id`/`brand` NULL (atau kedua-dua free-text berbeza) tidak dilaporkan sebagai conflict; pemilik terdahulu tidak dapat notis `hasConflict`.
- **Fix:** guna `IS NOT` / `coalesce(...) is not coalesce(...)` dan bandingkan teks brand/model yang di-coalesce; tambah `chassisNumber is not null` handling yang konsisten dengan komen.

## M12

**Entri catalog tidak aktif masih di-resolve untuk kenderaan baharu**

- **Kategori:** potential loophole · **Severity:** MEDIUM
- **Fail:** `src/features/system/repositories/d1-catalog-repository.ts:151-180` (`findByName`), banding dengan `listChoices` `:118-136`
- **Isu:** `findByName` tiada filter `isActive = true`. Selepas super admin matikan brand/model/variant, form sembunyikan ia, tetapi menaip nama yang sama masih resolve kepada row tidak aktif dan memautkan kenderaan baru kepadanya.
- **Kesan:** data tidak aktif terus digunakan; niat "deactivate" tidak berkesan.
- **Fix:** tambah `eq(table.isActive, true)` dalam `findByName` (atau jatuh ke free-text secara eksplisit).

## M13

**Postcode/Catalog update & setActive anggap berjaya walaupun 0 row berubah**

- **Kategori:** error · **Severity:** MEDIUM
- **Fail:** `src/features/system/repositories/d1-postcode-repository.ts:47-72`, `src/features/system/repositories/d1-catalog-repository.ts:94-117`
- **Isu:** `update`/`rename`/`setActive` abaikan bilangan row terkesan; `PostcodeService.edit` tidak semak kewujudan. Pre-check `taken` kemudian `UPDATE` juga racy — dua admin serentak boleh dapat raw SQLite unique constraint error.
- **Kesan:** user nampak "saved" untuk id salah/hilang; ralat teknikal bocor sebagai `internal` bila race berlaku.
- **Fix:** gunakan `.returning()`/`changes` dan pulangkan `rows.length > 0`; tangani conflict melalui `onConflictDoNothing` atau catch constraint → domain error (`alreadyListed`).

## M14

**Deploy preflight tak semak secret wajib + bypass hostname local**

- **Kategori:** error · **Severity:** MEDIUM
- **Fail:** `scripts/check-deploy.mjs:6-13`, `src/config/env.ts:13-33`, `.env.example:1-6`, `src/infrastructure/security/index.ts:12-14`, `src/infrastructure/mail/index.ts:10-11`
- **Isu:** `deployProblems()` hanya semak `APP_URL` dan `MAIL_FROM`; tidak semak `DATA_KEY` atau `RESEND_API_KEY` (Cloudflare secrets), dan `.env.example` tidak dokumen `DATA_KEY`. `LOCAL_HOST` regex tidak menolak hostname bertitik hujung (`localhost.`).
- **Kesan:** deploy lulus preflight tetapi crash pada login super admin pertama (`/security/two-step` → `getSecretBox` throw) atau pada semua aliran e-mel. `APP_URL=https://localhost.` pula lulus semakan.
- **Fix:** semak kewujudan `DATA_KEY`/`RESEND_API_KEY` dalam preflight, tambah `DATA_KEY` dalam `.env.example`, dan normalize/strip trailing dot sebelum uji `LOCAL_HOST`.

---

## LOW

## L1

**`endOtherSessionsAction` langgar polisi `/security`**

- **Kategori:** loophole · **Severity:** LOW
- **Fail:** `src/features/auth/actions/auth-actions.ts:34-39`, `src/features/auth/services/auth-service.ts:327-332`
- **Isu:** Hanya `requireUser`; tiada `confirmPassword`, tiada `confirmIfOn`, tiada `ownerNotice` — berbeza dengan semua tindakan lain dalam `second-step-actions.ts:44-57`.
- **Kesan:** pencuri cookie sesi boleh menamatkan semua sesi lain owner (mengunci owner keluar dari peranti lain) tanpa password/2FA, tanpa amaran e-mel.
- **Fix:** laluan melalui helper `change(password, ...)` (password + `confirmIfOn`) dan/atau hantar `ownerNotice`.

## L2

**`resetPasswordAction` tiada rate limit**

- **Kategori:** vulnerable (low) · **Severity:** LOW
- **Fail:** `src/features/auth/actions/auth-actions.ts:65-67`, `src/features/auth/services/auth-service.ts:376-395`
- **Isu:** Satu-satunya endpoint tanpa `limitByIp`/limiter; tidak terima `clientIp`. Setiap call buat D1 lookup; dengan token sah (atau bocor) boleh berulang HIBP + Argon2 tanpa throttle.
- **Fix:** hantar `clientIp()` dan panggil `limitByIp("reset_password", ip, ...)` sebelum lookup token.

## L3

**Cookie sesi: `Secure` bergantung pada `APP_URL` case-sensitive + bukan `__Host-`**

- **Kategori:** potential vulnerable · **Severity:** LOW
- **Fail:** `src/features/auth/services/session.ts:19-27`, `src/config/env.ts:17-33`, `next.config.ts:28-31`
- **Isu:** `secure: getAppUrl().startsWith("https:")`; `deployProblems` guna `new URL(url).protocol` (case-insensitive). `APP_URL=HTTPS://...` lulus preflight tetapi cookie tanpa `Secure`. Nama `kb_session` tiada prefix `__Host-`, dan repo sendiri menyatakan sibling subdomain mungkin projek lain → risiko cookie tossing/session fixation.
- **Fix:** `secure: process.env.NODE_ENV === "production"` atau `new URL(getAppUrl()).protocol === "https:"`; pertimbangkan nama `__Host-kb_session` (path `/`, tiada domain).

## L4

**Normalization/parsing sebelum length check & sebelum rate limit**

- **Kategori:** potential vulnerable · **Severity:** LOW
- **Fail:** `src/features/auth/lib/validation.ts:9-15,28-41,44-53`, `src/features/auth/services/auth-service.ts:111-120,148-151,445-453`, `src/features/calendar/services/event-service.ts:179-235`
- **Isu:** `parseEmail` buat `trim().toLowerCase()` sebelum cek `length > 254`; `tidyName` buat `normalize("NFKC")` + regex sebelum cek panjang; `cleanText`/`cleanLines` sama. `register`/`login`/`requestLink` parse sebelum `limitByIp`. Payload besar burn CPU Worker kemudian throw sebelum sentuh bucket rate limit.
- **Fix:** reject panjang mentah awal (sebelum normalize), dan panggil rate limit IP sebelum parse dalam action unauthenticated.

## L5

**Race `createSession` dengan suspension — sesi hidup semula selepas unsuspend**

- **Kategori:** potential loophole · **Severity:** LOW
- **Fail:** `src/features/auth/repositories/d1-auth-repository.ts:99-108`, `src/features/auth/repositories/d1-passkey-repository.ts:164-171`, `src/features/auth/repositories/new-session.ts:22-56`
- **Isu:** `holds` untuk insert sesi hanya semak `user_credentials` (password) atau `passkeys`; tidak semak `users.status = 'active'` / `emailVerifiedAt IS NOT NULL`. `login()` semak `account.isSuspended` dari bacaan terdahulu.
- **Kesan:** jika suspension berlaku antara check dan insert, sesi baru tetap masuk; semasa suspended ia tersembunyi oleh `liveCookie`, tetapi selepas unsuspend trigger tidak berjalan lagi → sesi sah sehingga 30 hari.
- **Fix:** tambah syarat status/verified dalam `holds` (atau dalam `insertSession` SQL).

## L6

**Akaun suspended masih boleh verify email / reset password**

- **Kategori:** potential loophole · **Severity:** LOW
- **Fail:** `src/infrastructure/database/migrations/0000_init.sql:474-478`, `src/features/auth/services/auth-service.ts:348-395`
- **Isu:** Trigger suspend hanya padam `sessions`, bukan `email_tokens`; `verifyEmail` dan `resetPassword` tidak check `isSuspended` (`checkPassword` abaikan field itu).
- **Kesan:** link pra-suspend masih boleh ubah state akaun (tandakan email verified, tukar password) walaupun login tetap disekat.
- **Fix:** padam `email_tokens` dalam trigger suspend dan tolak `verifyEmail`/`resetPassword` untuk akaun bukan `active`.

## L7

**`getMailer()` baca `process.env`, bukan Cloudflare env**

- **Kategori:** potential vulnerable · **Severity:** LOW
- **Fail:** `src/infrastructure/mail/index.ts:5-13` vs `src/infrastructure/app-url.ts:11-17`, `src/infrastructure/security/index.ts:8-16`
- **Isu:** `getAppUrl`/`getSecretBox` sengaja baca `getCloudflareContext().env`, tetapi `getMailer` baca `process.env`. OpenNext mempopulasi `process.env` daripada `.env` build (`next-env.mjs`), jadi nilai local boleh terpakai kalau secret Cloudflare tiada.
- **Kesan:** deploy lupa set `RESEND_API_KEY`/`MAIL_FROM` tetapi build dibuat dari mesin yang ada `.env` → e-mel dihantar guna credential local dan bukannya gagal.
- **Fix:** dalam production baca `RESEND_API_KEY`/`MAIL_FROM` dari `getCloudflareContext().env` seperti `APP_URL`/`DATA_KEY`.

## L8

**`getSecretBox()` guna key dev bila `NODE_ENV !== production`**

- **Kategori:** potential loophole · **Severity:** LOW
- **Fail:** `src/infrastructure/security/index.ts:8-16`
- **Isu:** fallback `Buffer.alloc(32, "development only")` dipilih hanya berdasarkan `NODE_ENV`. Kalau preview/staging deploy tanpa `NODE_ENV=production`, secret TOTP dan backup codes disulitkan dengan key yang diketahui umum.
- **Fix:** fail closed untuk apa-apa deployment; benarkan key fallback hanya dengan flag dev eksplisit (contoh `ALLOW_DEV_KEY=1`).

## L9

**`ConsoleMailer` log URL bertoken**

- **Kategori:** potential loophole · **Severity:** LOW
- **Fail:** `src/infrastructure/mail/mailer.ts:62-66`, `src/infrastructure/mail/index.ts:5-13`, `wrangler.jsonc` (observability enabled)
- **Isu:** Bila `NODE_ENV !== production` dan Resend tiada, `ConsoleMailer` cetak `to` dan `action.url` termasuk `#token=...` (reset/verify/change-email).
- **Kesan:** kalau preview/staging berjalan tanpa env production atau `RESEND_API_KEY`, token sah masuk log worker/observability.
- **Fix:** redact fragmen token dalam log, atau benarkan ConsoleMailer hanya dengan flag dev eksplisit.

## L10

**`networkOf` IPv6 edge cases + fallback `"unknown"`**

- **Kategori:** potential loophole · **Severity:** LOW
- **Fail:** `src/features/auth/lib/network.ts:5-23`, `src/features/auth/services/client-ip.ts:6-7`
- **Isu:** Mana-mana IPv6 yang mengandungi `.` dianggap IPv4-mapped dan mengambil dotted quad terakhir (NAT64/6to4 `2001:db8::192.0.2.1` jadi bucket IPv4); bentuk hex IPv4-mapped (`::ffff:cb00:7101`) jatuh ke satu bucket `0:0:0:0::/56`; tanpa `cf-connecting-ip`, semua klien kongsi bucket `"unknown"`.
- **Kesan:** rate-limit bypass/collision — klien tertentu boleh kongsi bucket dan saling menyekat, atau dapat bucket lebih halus daripada `/56`.
- **Fix:** hanya khas untuk prefix `::ffff:` / `::` sebenar; normalize header; jangan jatuh ke satu bucket kongsi (atau tolak/rate-limit berasingan).

## L11

**`RateLimiter` jalankan global cleanup pada setiap `allow()`**

- **Kategori:** potential loophole · **Severity:** LOW
- **Fail:** `src/infrastructure/database/rate-limiter.ts:14-28`
- **Isu:** Setiap `allow()` — termasuk yang ditolak — jalankan `DELETE FROM rate_limits WHERE resets_at < now` table-wide dalam batch yang sama.
- **Kesan:** di bawah credential stuffing, setiap percubaan darabkan write D1 + lock; boleh jadi bottleneck/DoS.
- **Fix:** jalankan cleanup secara opportunistic (setiap N call / scheduled) atau hadkan delete; hentikan increment bila jauh melebihi limit.

## L12

**Timing oracle untuk akaun legacy scrypt**

- **Kategori:** potential vulnerable · **Severity:** LOW
- **Fail:** `src/features/auth/lib/password.ts:30-62`, `src/features/auth/services/auth-service.ts:432-439`
- **Isu:** Email tidak wujud jalankan `verifyNothing()` (Argon2id m=19456, t=2); akaun wujud dengan hash `scrypt$...` jalankan `verifyScrypt` (N=1024, jauh lebih laju). Mesej ralat sama, tetapi masa respons berbeza.
- **Kesan:** enumerasi kewujudan akaun (dan status hash legacy) untuk akaun yang belum migrate.
- **Fix:** samakan kos dummy dengan hash tersimpan, atau migrate hash legacy secara out-of-band.

## L13

**Overnight continuation hilang / label salah**

- **Kategori:** error · **Severity:** LOW
- **Fail:** `src/features/calendar/lib/calendar.ts:139,148-160,50-53`, `src/features/calendar/components/week-grid.tsx:117-131`, `src/features/calendar/components/item-chip.tsx:52-75`, `src/features/calendar/components/item-details.tsx:25-34`
- **Isu:** Event 20:00 → 01:00 esok (`isSpread` false) hanya jadi item pada hari mula. `listItems` tapis ikut `daysOf` (Isnin–Ahad) → continuation hilang dari list dan day dialog; overview circle dan sempadan bulan drop item kerana `buildCalendar` tapis `day`; `blocksOf` papar blok Isnin 00:00–01:00 dengan `item.day`/`startsAt`/`endsAt` asal → label "8 malam – 1 pagi" dan butiran tunjuk hari Ahad.
- **Fix:** hasilkan continuation `CalendarItem` sendiri (day esok, 00:00 → `endsAt`) semasa membina item untuk julat, dan guna day/masa override dalam `ItemChip`/`ItemDetails`.

## L14

**`groupEvents` pecah bila `createdBy` NULL + duplicate pairing arbitrary**

- **Kategori:** potential error · **Severity:** LOW
- **Fail:** `src/features/calendar/lib/calendar.ts:212-229`, `src/infrastructure/database/schema/calendar.ts:75`
- **Isu:** Kunci merge ialah `createdBy ? JSON.stringify([createdBy, content]) : id`. Bila akaun pembuat dipadam, FK `created_by` jadi NULL (`set null`) → salinan multi-circle tak lagi merge dan dipaparkan berasingan; edit satu salinan tinggalkan yang lain. Bila satu circle ada dua event sama `e1,e2` dan circle lain ada `e3`, `e3` merge dengan `e1` dan `e2` diasingkan secara arbitrary.
- **Fix:** simpan explicit `group_id` yang sama untuk semua salinan multi-circle dan group berdasarkan itu; buat fallback duplicate deterministik.

## L15

**`readEventFields` tukar field hilang jadi literal `"null"`**

- **Kategori:** potential error · **Severity:** LOW
- **Fail:** `src/features/calendar/components/event-fields.tsx:92-103`
- **Isu:** `String(form.get(name))` menghasilkan `"null"` bila input tiada dalam `FormData`. `place`/`notes` (`String(...) || null`) akan simpan string `"null"`; `title` jadi `"null"`; `startsAt`/`endsAt`/`endsOn` gagal validasi.
- **Kesan:** latent sekarang (semua field sentiasa dirender), tetapi pecah jika ada field conditional atau DOM omission.
- **Fix:** helper `const value = form.get(name); return typeof value === "string" && value !== "" ? value : null`.

## L16

**`parse()` type confusion**

- **Kategori:** potential error · **Severity:** LOW
- **Fail:** `src/features/calendar/services/event-service.ts:179-235` (`asId` coercions `:192,200-201,223`)
- **Isu:** `asId(fields.endsOn) || day`, `asId(fields.startsAt) || null`, `asId(fields.endsAt) || null`, `asId(fields.label) || null` menukar nilai bukan-string (number/object/array) menjadi "tiada" dan bukannya ralat. Contoh `{ endsOn: 20261225 }` disimpan sebagai event sehari, bukan ditolak.
- **Fix:** semak `typeof` setiap field sebelum coercion; reject non-string non-null dengan `event.*.invalid`.

## L17

**Skema guard kurang: email invitation lowercase + `circle_events` enum**

- **Kategori:** potential error · **Severity:** LOW
- **Fail:** `src/infrastructure/database/schema/circle.ts:89-112` (invitations), `:115-164` (`circle_events`)
- **Isu:** `circle_invitations.email` tiada `CHECK (email = lower(email))` (unique index `(circle_id, email)` case-sensitive; matching case-sensitive — service normalize, tetapi raw/legacy insert uppercase jadi tidak boleh diterima dan boleh bypass unique). `circle_events.action/from_role/to_role` enum TS sahaja tanpa CHECK SQL (setiap enum lain ada CHECK).
- **Fix:** tambah `CHECK (email = lower(email))` atau `COLLATE NOCASE` unique index; tambah CHECK untuk action/role.

## L18

**Index missing pada `profile_shares.user_id` dan task user FK**

- **Kategori:** potential error · **Severity:** LOW
- **Fail:** `src/infrastructure/database/schema/personal.ts:89-104`, `src/infrastructure/database/schema/task.ts:29-37`
- **Isu:** `profile_shares` PK `(circle_id, user_id)`, tetapi `listShares(userId)` (`d1-profile-repository.ts:41-49`) filter `user_id` sahaja → full scan setiap profil load. `tasks.created_by`/`tasks.completed_by` FK `ON DELETE SET NULL` tanpa index (jadual sibling ada index).
- **Fix:** tambah `profile_shares_user_idx`, `tasks_created_by_idx`, `tasks_completed_by_idx` dalam migration baru.

## L19

**Race kecil dalam second-step**

- **Kategori:** potential error · **Severity:** LOW
- **Fail:** `src/features/auth/services/second-step-service.ts:125-152` (`addAnother`), `:182-195` (`renewBackupCodes`), `:77-81,119-123` (`finishSetup`/`turnOn`)
- **Isu:** Nama authenticator duplicate disemak di service kemudian insert berasingan tanpa unique constraint DB → dua request serentak boleh cipta nama sama. `renewBackupCodes`: dua renew serentak sama-sama spend code dan replace; batch terakhir menang, codes yang dipulangkan oleh request pertama jadi invalid. `connectFirst` + `pass` bukan satu batch.
- **Fix:** unique index `(user_id, lower(name))` + map conflict; gabungkan spend + replace dalam satu batch; pertimbangkan batch untuk connect/pass.

## L20

**Website copy tidak sepadan dengan kod (AGENTS wajib sepadan)**

- **Kategori:** error · **Severity:** LOW
- **Fail:** `src/features/website/components/security-section.tsx:22-30`, `src/features/website/components/privacy-article.tsx:49-52,55-59,80-86`, `src/features/vehicles/services/vehicle-service.ts:142-151`, `src/features/calendar/services/event-service.ts:168-177`, `src/features/circles/services/circle-service.ts:172`
- **Isu:**
  - `security-section.tsx:24`: "tidak akan memintanya daripada anda" — tetapi form `/security` meminta password semasa (`proof-fields`).
  - `security-section.tsx:30`: "lima kata laluan salah berturut-turut menyekat cubaan dari rangkaian itu" — implementasi: 5/akaun+rangkaian, 50/akaun/15 min, 30/rangkaian login/15 min.
  - `privacy-article.tsx:80-86`: "Butiran acara yang dibuang kekal dalam sejarah" — `describe()` hanya simpan title, tarikh/masa, tempat; `label` dan `notes` tidak disimpan (memang diuji "never copied to history").
  - `privacy-article.tsx:55-59`: tidak menyebut invitee nampak e-mel penjemput; `circle-service.ts:172` dan `listInvitationsFor` (`users.email AS invitedBy`) mendedahkannya.
  - `privacy-article.tsx:49-52`: "tanpa nama atau butiran akaun lain" — tetapi `findSharedPlate` error (`vehicle-service.ts:147-150`) sebut `ownerName` + `circleName`.
- **Fix:** selaraskan salinan atau kod (dan kemas kini kedua-duanya bersama, seperti dikehendaki AGENTS).

## L21

**`seed-superadmin` — `JSON.parse` tak berjaga & permission fail sedia ada**

- **Kategori:** error · **Severity:** LOW
- **Fail:** `scripts/seed-superadmin.mjs:52,78-96`
- **Isu:** `JSON.parse(stdout)` boleh throw jika wrangler keluarkan output bukan JSON (boleh berlaku selepas INSERT pertama berjaya → state separa). `writeFileSync(..., { mode: 0o600 })` hanya apply semasa create; jika `CREDENTIALS.md` sudah wujud dengan permission longgar, ia tidak diketatkan; symlink juga tidak ditangani.
- **Fix:** bungkus parse dengan try/catch + mesej bersih; `chmodSync("CREDENTIALS.md", 0o600)` selepas menulis.

## L22

**Tiada error boundary**

- **Kategori:** error · **Severity:** LOW
- **Fail:** `src/app/layout.tsx`, `src/app/(app)/layout.tsx` (tiada `error.tsx` / `global-error.tsx`)
- **Isu:** Ralat RSC/server (D1 down, `DATA_KEY` tiada, `getCloudflareContext` gagal) jatuh ke halaman default Next.
- **Fix:** tambah `src/app/global-error.tsx` dan `src/app/(app)/error.tsx` dengan mesej generik + butang cuba lagi.

## L23

**`revokeInvitation` untuk jemputan expired beri ralat "circle.changed"**

- **Kategori:** error · **Severity:** LOW
- **Fail:** `src/features/circles/services/circle-service.ts:182-197`, `src/features/circles/repositories/d1-circle-repository.ts:104-120`
- **Isu:** `revokeInvitation` cari jemputan melalui `listInvitations()` yang tapis `expiresAt > now`; jemputan yang baru expired tidak dijumpai → throw `changed()`.
- **Kesan:** UI tunjuk ralat misleading; row orphan kekal sehingga invite seterusnya.
- **Fix:** lookup ikut `id + circle_id` (bukan senarai unexpired), atau pulangkan no-op untuk expired.

## L24

**`dropMember` bergantung sepenuhnya pada FK cascade untuk `*_shares`**

- **Kategori:** potential loophole · **Severity:** LOW
- **Fail:** `src/features/circles/repositories/d1-circle-repository.ts:496-520`, `src/infrastructure/database/client.ts` (tiada `PRAGMA foreign_keys`), `schema/personal.ts:89-104,222-241`
- **Isu:** Sharing tamat apabila ahli keluar hanya melalui `ON DELETE CASCADE` FK `(circle_id,user_id) → circle_members`. `client.ts` tidak set `PRAGMA foreign_keys`; D1 default on dan test cover, tetapi tiada assertion runtime.
- **Kesan:** jika FK enforcement off/misconfigured, `profile_shares`/`vehicle_shares` kekal dan mendedahkan data ahli yang keluar.
- **Fix:** delete `profile_shares`/`vehicle_shares` untuk `(circleId,userId)` secara eksplisit dalam `dropMember`, atau assert `PRAGMA foreign_keys` di startup/test.

## L25

**Scoping peringkat repository lemah + `listShared` pilih chassis/engine**

- **Kategori:** potential vulnerable · **Severity:** LOW
- **Fail:** `src/features/vehicles/repositories/d1-vehicle-repository.ts:82-99,143-208,235-257`, `src/features/vehicles/services/vehicle-service.ts:251-257`
- **Isu:** `find`/`update`/`remove`/`listLevels`/`listShares`/`addService`/`updateService`/`removeService` filter hanya ikut `vehicleId` (bukan `ownerId`); scoping bergantung sepenuhnya pada service. `listShared` dan `VEHICLE` (`:43-64`) pilih `chassisNumber`/`engineNumber`; `forCircle` buang di service.
- **Kesan:** selamat dengan caller sekarang, tetapi caller baru yang tersilap boleh bypass authorization; chassis/engine sempat masuk memori service.
- **Fix:** tambah `ownerId`/`circleId` pada predikat repo; pilih kolum selamat terus dalam `listShared`.

---

## INFO / HARDENING

## I1

**CSP guna `script-src 'unsafe-inline'`**

- **Kategori:** potential vulnerable · **Severity:** INFO
- **Fail:** `next.config.ts:8-17`, `src/shared/components/providers/theme-provider.tsx:36,202`
- **Isu:** `'unsafe-inline'` dibenarkan kerana halaman static; tiada XSS sink user-controlled ditemui (`dangerouslySetInnerHTML` hanya script tema constant).
- **Kesan:** sebarang ciri masa depan yang render HTML/markdown tanpa sanitize akan terus exploitable.
- **Fix:** kekalkan teks user dalam React text nodes; pertimbang hash script statik/nonce; review CSP sebelum tambah HTML rendering.

## I2

**`staticAssetsIncrementalCache` tak boleh revalidate**

- **Kategori:** potential error · **Severity:** INFO
- **Fail:** `open-next.config.ts:1-8`
- **Isu:** Config komentar sendiri: cache hanya untuk app yang tidak pernah revalidate; `set`/`delete` akan log error. Sekarang tiada `revalidatePath`/`revalidateTag`/`cacheComponents`, dan halaman private dynamic.
- **Fix:** dokumen invariant atau tukar ke writable cache (R2/KV) sebelum aktifkan ISR/revalidation.

## I3

**Direktori `rollbacks/` tiada**

- **Kategori:** error · **Severity:** INFO
- **Fail:** `scripts/db.mjs:19,143-147`
- **Isu:** `db:down` jangka `src/infrastructure/database/rollbacks/<migration>.sql`; direktori tiada. Migration pertama special-case (`empty(db)`), jadi berfungsi sekarang, tetapi migration ke-2 akan gagal.
- **Fix:** cipta direktori + rollback SQL untuk setiap migration baru.

## I4

**Passkey login rate limit kongsi bucket untuk start + finish**

- **Kategori:** potential loophole · **Severity:** INFO
- **Fail:** `src/features/auth/services/passkey-service.ts:201-214` (dipanggil di `:133` dan `:144`)
- **Isu:** Bucket `passkey:ip:<network>` had 60/15 min dikongsi oleh `startLogin` dan `finishLogin` → efektif ~30 cubaan; penyerang boleh habiskan bucket untuk blok login passkey satu rangkaian (DoS kecil).
- **Fix:** asingkan bucket start/finish atau naikkan had finish.

## I5

**Passkey `createSession` update `signCount` luar batch**

- **Kategori:** potential error · **Severity:** INFO
- **Fail:** `src/features/auth/repositories/d1-passkey-repository.ts:146-172`
- **Isu:** `UPDATE passkeys SET sign_count...` dijalankan dahulu, kemudian `insertSession()` dalam batch berasingan. Ada guard `eq(signCount)` (bagus), tetapi kemajuan counter boleh commit tanpa sesi jika insert gagal.
- **Fix:** masukkan update passkeys + insert session dalam satu batch.

## I6

**DB CHECK untuk `calendar_events` lebih lemah daripada validasi service**

- **Kategori:** potential loophole · **Severity:** INFO
- **Fail:** `src/infrastructure/database/schema/calendar.ts:32-64`, `0000_init.sql:273-282,300-309`
- **Isu:** SQLite `trim()` hanya buang ruang; `notes`/`place` newline sahaja lulus `length(trim(col)) between 1 and ...`; `day is date(day)` menerima tahun di luar 2000–2099 jika ditulis terus ke DB. Service menghalang kedua-duanya (defense-in-depth).
- **Fix:** `trim(col, char(9,10,13,32))` dan tambah julat tahun jika direct DB write dianggap ancaman.

---

## Ciri baharu disemak (25 Dis 2026)

Ciri yang masuk selepas audit asal turut disemak — tiada CRITICAL/HIGH.

- **Lists** (`src/features/lists`) (**ciri ini dibuang pada 25 Dis 2026**; kod terakhir dalam commit `ec694f7`): tenant/role disemak dalam SQL melalui `holds(actor)`; id item UUID + `on conflict (id) do nothing` untuk retry idempotent; personal list owner-scoped; `done_by` diisi hanya pada tick pertama. Nota kecil: `rename` dibenarkan untuk mana-mana helper (konsisten dengan edit item; `remove` guna `canRemoveList`).
- **Avatar** (`src/features/profile/.../avatar-*`, `src/app/avatars/[avatarId]/route.ts`, `src/infrastructure/storage`): bucket R2 `FILES` private; route semak sesi + `canSee` (diri atau ahli circle yang sama, circle belum dipadam); `Cache-Control: private, immutable`; JPEG magic + had 800 KB + rate limit 20/hari; id baharu setiap tukar, fail lama dipadam selepas DB berubah; `users.avatar_id` unique.
- **Personal tasks** (`src/features/tasks/services/personal-task-service.ts`, `d1-personal-task-repository.ts`): owner-scoped, optimistic concurrency (`isUnchanged`), `completeOnce` dalam satu batch, cleanup selepas 30 hari.
- **Repeat tasks/events** (`src/features/tasks/lib/repeat.ts`, `calendar/lib/event-time.ts`): diuji (212 test lulus), termasuk 29 Feb dan sempadan tahun.

---

## Disahkan OK (tiada isu)

- **SQL injection:** semua nilai user di-bind; `sql.raw` hanya identifier/constant dalaman (`schema/columns.ts`, `d1-vehicle-repository.ts:122-124`); sorting/filter/pagination DataTable client-side (TanStack).
- **Tenant isolation & IDOR:** semua 12 fail actions panggil `requireUser`; service semak semula membership/owner; `recordChange()` + `holds()` dalam batch; composite FK tenant; `?circle=` calendar disemak terhadap `listCircles(user)`; personal events owner-scoped; system guna `requireSuperAdmin` + `openSystemPage`.
- **Auth flow:** Argon2id (OWASP m=19MiB,t=2), token 256-bit di-hash SHA-256, email token single-use + purpose-bound, session rotation selepas second step, backup code delete atomik, TOTP replay guard `lastStep`, secret box AES-256-GCM random 12-byte IV + AAD, `hashToken`/`timingSafeEqual` digunakan dengan betul.
- **Passkey:** `expectedOrigin`/`expectedRPID` dari APP_URL, `requireUserVerification: true`, challenge disimpan hash + single-use + purpose/user-bound, signCount concurrency guard, credential id global PK, reset password padam semua passkey, email verified disemak.
- **Open redirect / CSRF / XSS:** `pathAfterLogin` (`auth/lib/redirect.ts:11-24`) tolak origin luar, `//`, backslash tricks; tiada route handler/GET mutation; semua `<form>` guna `method="post"`; tiada sink user-controlled (`dangerouslySetInnerHTML` hanya tema constant), mail HTML escape `&<>"`, token tidak disimpan localStorage.
- **Secrets & scripts:** `.env*` (kecuali `.env.example`), `CREDENTIALS.md`, `backups/` di-gitignore dan tidak tracked; `db.mjs` guna spawn arg-array, backup 0700/0600, `:remote` hanya untuk `up`/`status`.
- **Caching:** tiada `revalidatePath`/ISR/`cacheComponents`; private pages depend `cookies()`/`requireUser` → dynamic; prerender manifest hanya public/auth pages.
- **Tests:** 293 test lulus (auth, second-step, passkey, calendar, shifts, vehicles, schema, rate limiter, log error, avatar, personal task, network, db script, receipts, e-invoice, tax profile, AI, accounts).

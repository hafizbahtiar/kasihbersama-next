# TODO — Fix Findings

Rujukan penuh: [vulnerable.md](./vulnerable.md)

Status: `[ ]` belum · `[x]` siap · `[-]` disemak, tidak perlu dibetulkan
Static check selepas setiap perubahan: `npm run typecheck`, `npm run lint`, `npm test`

Verifikasi bebas: **25 Dis 2026** — semua `[x]` disemak semula dalam kod; `npm run typecheck` ✅ · `npm run lint` ✅ · `npm test` ✅ **212/212**. Residu kecil dicatat di bawah item berkaitan; ciri baharu (lists, avatar, personal tasks, repeat) turut disemak — tiada CRITICAL/HIGH.

Semakan penuh kedua: **25 Dis 2026** — ciri baru (resit/e-Invois/QR, AI, tax profile, reminders, system accounts, `clean-build`, `push-secrets`); `npm run typecheck` ✅ · `npm run lint` ✅ · `npm test` ✅ **293/293**. 0 CRITICAL/HIGH; **6 MEDIUM (M15–M20)** + **24 LOW (L26–L49)** baharu, 28 dibetulkan, 2 diterima dengan sebab (L30, L33). Tiada regresi fix lama.

Disemak semula: **25 Dis 2026** — kesemua 28 fix disahkan dalam kod; L30/L33 diterima; 293/293 test lulus. Ciri baharu `account` (`/my-data` dan padam akaun) turut disemak.

---

## Semakan penuh kedua (25 Dis 2026) — ciri baharu

### P1 — MEDIUM (perlu dibetulkan)

- [x] **M15** — Cache imej resit/avatar `private, max-age=31536000, immutable` → revoke akses tak berkesan (keluar circle/logout/padam masih dilayan cache). Fail: `src/app/receipts/[photoId]/route.ts:18`, `src/app/avatars/[avatarId]/route.ts:18`
  - **25 Dis 2026:** Resit kini `private, no-store`. Gambar profil `private, no-cache` dengan ETag: pelayar bertanya setiap kali, dan akses yang ditarik balik mendapat 404. Ujian: `picture-response.test.ts`.
- [x] **M16** — Mutasi task tiada rate limit (edit/complete/reopen/editPayment/removePayment, circle + personal); `complete` berulang boleh flood history/rekod bayaran. Fail: `src/features/tasks/services/task-service.ts:138-381`, `personal-task-service.ts:49-95`
  - **25 Dis 2026:** Had `task:change` 500 sehari untuk setiap perubahan, dikira sebelum input dibaca, circle dan peribadi. `complete` untuk tarikh akan datang SENGAJA dibenarkan: bil sering dibayar awal. Ujian: `task-service.test.ts`, `personal-task-service.test.ts`.
- [x] **M17** — `listEvents` `isWork` tiada glob `receipt_*` (dan `list_*` dah tiada) → history resit masuk `otherEvents` (cap 200) boleh timbus history peranan. Fail: `src/features/circles/repositories/d1-circle-repository.ts:123-147`
  - **25 Dis 2026:** `receipt_*` dikira sebagai kerja, `list_*` dibuang. Ujian: `task-service.test.ts`.
- [x] **M18** — `spendAppCode` `box.open` tanpa try/catch per authenticator → satu row rosak/DATA_KEY lama buat login TOTP 500. Fail: `src/features/auth/services/second-step-service.ts:294-300`
  - **25 Dis 2026:** Setiap aplikasi dibuka sendiri; yang rosak dilog dan dilangkau. Jika tiada satu pun boleh dibuka, orang itu diberitahu supaya guna kod sandaran. Ujian: `second-step-service.test.ts`.
- [x] **M19** — AI `max_tokens` hanya dihantar bila reasoning `off` (model thinking tiada cap); health check batch 5 panggilan berbayar bagi 1 kredit `ai:check`. Fail: `src/infrastructure/ai/openai-compatible.ts:50`, `src/features/tasks/services/receipt-reader.ts:55`, `src/features/system/services/ai-health.ts:44-78`
  - **25 Dis 2026:** `max_tokens` sentiasa dihantar dan wajib dalam `AiRequest`; model yang berfikir mendapat tambahan 10,000. Disahkan dengan pembekal sebenar: empat model dalam pelan ini mematuhinya semasa berfikir (Gemini perlukan pelan Pro, tidak diuji). `ai:check` dikira bagi setiap model. Ujian: `receipt-reader.test.ts`, `ai-setting.test.ts`.
- [x] **M20** — Erase circle padam folder R2 sebelum guarded SQL delete (`runsPlatform`); tiada audit/typed confirm/rate limit. Fail: `src/features/system/services/deleted-circle-service.ts:24-36`, `src/features/tasks/services/receipt-photos.ts:83-86`
  - **25 Dis 2026:** Pangkalan data dahulu, dengan semakan peranan, kemudian gambar. Jika gambar gagal, tekan sekali lagi menyambungnya. Nama circle mesti ditaip, ada had, dan direkodkan dalam `system_events`. Ujian: `accounts.test.ts`.

### P2 — LOW

- [x] **L26** — Tax profile `list()` decrypt semua TIN/idNumber ke payload RSC `/profile` untuk semua tab. Fail: `src/app/(app)/profile/page.tsx:29`, `src/features/profile/services/tax-profile-service.ts:40-50`
  - **25 Dis 2026:** Halaman hanya menerima TIN bertopeng; nombor penuh diambil apabila Sunting atau Salin ditekan. Ujian: `tax-profile-service.test.ts`.
- [x] **L27** — Decrypt tax profile gagal tapi `checkedAt` kekal; `check()` early-return; log cause. Fail: `src/features/profile/services/tax-profile-service.ts:85-95,156-164`
  - **25 Dis 2026:** Tanpa kunci yang betul, `checkedAt` dianggap kosong dan boleh disemak semula selepas diisi. Log tidak lagi membawa punca asal. Ujian: `tax-profile-service.test.ts`.
- [x] **L28** — `saveOnce` anggap sebarang `UNIQUE *.id` conflict sebagai berjaya (tax/task/person/event/circle add) → lapor ok tanpa tulis. Fail: `src/infrastructure/database/save-once.ts:5-14`, `src/features/profile/services/tax-profile-service.ts:53-66`
  - **25 Dis 2026:** `saveOnce` mengesahkan row itu milik orang atau circle yang sama; jika tidak, ralat asal dibaling. Ujian: tugasan, acara dan maklumat cukai.
- [x] **L29** — Tax profile join `addresses` tanpa owner predicate (defense-in-depth). Fail: `src/features/profile/repositories/d1-tax-profile-repository.ts:36`
  - **25 Dis 2026:** Join alamat menyemak pemilik. Ujian: `tax-profile-service.test.ts`.
- [-] **L30** — Rename authenticator/passkey tanpa password/2FA & tanpa owner notice (luar senarai pengecualian AGENTS). Fail: `src/features/auth/actions/second-step-actions.ts:40-44`, `passkey-actions.ts:54-57`
  - **25 Dis 2026:** Diterima. Nama ialah label sahaja. Menambah atau membuang peranti tetap meminta bukti dan memberitahu pemilik, jadi menukar nama tidak memberi akses. Kini didokumenkan sebagai pengecualian ketiga dalam AGENTS.md.
- [x] **L31** — Restore akaun unverified hantar e-mel ke alamat belum disahkan. Fail: `src/features/system/services/account-service.ts:53-56`, `d1-account-repository.ts:77-80`
  - **25 Dis 2026:** `isEmailVerified` menentukan sama ada e-mel dihantar, untuk gantung dan pulih. Ujian: `accounts.test.ts`.
- [x] **L32** — Suspend/erase super admin tiada rate limit/audit/pengesahan taip. Fail: `src/features/system/actions/account-actions.ts:9-24`
  - **25 Dis 2026:** Had 50 perubahan sehari, rekod `system_events` dalam batch yang sama, dan nama circle mesti ditaip untuk memadamnya. Gantung/pulih kekal dengan satu pengesahan kerana boleh dibatalkan. Belum ada skrin untuk membaca rekod itu. Ujian: `accounts.test.ts`.
- [-] **L33** — `reopen`/`editPayment` bill boleh dilakukan mana-mana helper (tak simetri dengan `removePayment` `mustManage`); sahkan niat. Fail: `src/features/tasks/services/task-service.ts:262-280,324-336`
  - **25 Dis 2026:** Disengajakan. Komen dalam `task-service.ts` dan ujian "a payment can be corrected, by those who do tasks" menyatakannya: keluarga saling membantu, dan setiap perubahan direkodkan dengan nama serta jumlah asal.
- [x] **L34** — Guard optimistik tak lengkap: task `isUnchanged` omit title/dueAt/repeat/personId/dll; event personal abaikan `seen`, family JS-only. Fail: `d1-task-repository.ts:231-243`, `d1-personal-task-repository.ts:146-155`, `event-service.ts:95-135`
  - **25 Dis 2026:** Semua medan yang boleh berubah ada dalam syarat SQL tugasan dan acara. Acara peribadi juga menyemak `seen`. Ujian: `task-service.test.ts`, `personal-task-service.test.ts`, `event-service.test.ts`.
- [x] **L35** — Tiada index `paid_on` untuk `listPayments`/reminders. Fail: `src/infrastructure/database/schema/task.ts:166-171,198`
  - **25 Dis 2026:** Index `tasks_paid_idx` dan `personal_tasks_paid_idx` ditambah dalam `0000_init`.
- [x] **L36** — Upload JPEG hanya semak 3 bait magic + saiz; tiada had dimensi SOF/polyglot. Fail: `src/shared/lib/read-jpeg.ts:8-17`, `receipt-photos.ts:94-112`
  - **25 Dis 2026:** Struktur JPEG dibaca hingga saiznya; lebih 25 juta piksel ditolak. Ujian: `read-jpeg.test.ts`.
- [x] **L37** — `discardUnused` telan kegagalan delete R2 → orphan fail. Fail: `src/features/tasks/services/receipt-photos.ts:66-81`
  - **25 Dis 2026:** Pemadaman R2 dicuba tiga kali. Jika masih gagal, log menyebut kunci fail yang perlu dipadam sendiri; tiada baris gilir automatik. Ujian: `file-store.test.ts`.
- [x] **L38** — Rate limit selepas `readJpeg` (2.5 MB dibaca dulu). Fail: `receipt-reader.ts:33-51`, `receipt-photos.ts:94-106`
  - **25 Dis 2026:** Had dikira sebelum gambar dibaca, juga untuk gambar profil. Saiz disemak dahulu tanpa membacanya. Ujian: `task-service.test.ts`.
- [x] **L39** — `parseItems` type coercion (objek → `"[object Object]"`, numeric → `1`) + map sebelum had saiz. Fail: `src/features/tasks/lib/receipt-items.ts:21-47`
  - **25 Dis 2026:** Setiap medan mesti teks, dan lebih 500 baris ditolak sebelum diproses. Ujian: `task-service.test.ts`.
- [x] **L40** — `recordChanges([])` throw `rows[0].id`. Fail: `src/features/circles/repositories/record-change.ts:73-74`
  - **25 Dis 2026:** Senarai kosong memulangkan `false`. Ujian: `event-service.test.ts`.
- [x] **L41** — `postcode.update` race check-then-update → unique error mentah (residu M13). Fail: `src/features/system/repositories/d1-postcode-repository.ts:47-68`
  - **25 Dis 2026:** `UPDATE OR IGNORE`, seperti katalog. Ujian: `system.test.ts`.
- [x] **L42** — Reminders dalam root layout: 3N+5 query/penuh setiap page render, history tak terhad. Fail: `src/app/(app)/layout.tsx:18-26,53-55`, `src/features/reminders/services/index.ts:25-42`
  - **25 Dis 2026:** Loceng membaca tugasan yang belum selesai sahaja, dan resit melalui index baharu (L35). Bilangan query masih mengikut bilangan circle, tetapi pelan mengehadkannya. Layout tidak dimuat semula semasa bertukar halaman. Ujian: `task-service.test.ts`.
- [x] **L43** — Bell reminders basi hingga `visibilitychange`; banding jam client dengan `asOf` server. Fail: `src/features/reminders/components/reminder-bell.tsx:34,50-56`
  - **25 Dis 2026:** Loceng dimuat semula apabila hari berakhir di Malaysia, dikira oleh pelayan. Umur diukur dengan jam peranti itu sendiri sahaja. Ujian: `reminders.test.ts`.
- [x] **L44** — Privacy tak sebut had panggilan AI & LHDN dalam "Pihak ketiga" (AGENTS wajib). Fail: `src/features/website/components/privacy-article.tsx:165-183`
  - **25 Dis 2026:** Dasar privasi menyebut had bacaan AI dan LHDN dalam "Pihak ketiga", serta rekod tindakan pentadbir.
- [x] **L45** — `clean-build.mjs` buta symlink & hanya scan nilai `.env*` tempatan. Fail: `scripts/clean-build.mjs:29-39`
  - **25 Dis 2026:** Pautan simbolik diikuti dan diimbas. Binaan hanya dibuat pada komputer ini, jadi nilai `.env*` tempatan ialah semua kunci yang boleh bocor. Ujian: `clean-build.test.mjs`.
- [x] **L46** — `seed-superadmin` hantar SQL (termasuk hash Argon2) via `--command` argv. Fail: `scripts/seed-superadmin.mjs:33-45,73-77`
  - **25 Dis 2026:** SQL dihantar melalui fail sementara yang hanya boleh dibaca pengguna ini, kemudian dipadam. Ujian: `seed-superadmin.test.mjs`.
- [x] **L47** — `MYINVOIS_API_URL` tiada dalam push-secrets/wrangler vars → prod sentiasa endpoint default. Fail: `src/infrastructure/lhdn/index.ts:19-34`, `scripts/push-secrets.mjs:9-14`
  - **25 Dis 2026:** `MYINVOIS_API_URL` sebenar kini dalam `vars` wrangler. Jika `.env` menunjuk ke sandbox, kuncinya tidak dihantar ke laman sebenar. Ujian: `push-secrets.test.mjs`.
- [x] **L48** — ZDR AI tak dikuatkuasa struktur; consent/privacy hard-code "CommandCode" walaupun provider configurable. Fail: `src/infrastructure/ai/index.ts:13-31`, `models.ts:20-23`
  - **25 Dis 2026:** `noStorageHeaders` wajib bagi setiap pembekal. Nama pembekal dalam borang dan dasar privasi datang daripada tetapan.
- [x] **L49** — `ai_settings` tiada CHECK/audit. Fail: `src/infrastructure/database/schema/system.ts:120-126`
  - **25 Dis 2026:** CHECK untuk setiap kolum, dan setiap perubahan direkodkan dalam `system_events`. Ujian: `ai-setting.test.ts`.

---

## P1 — Integriti Calendar

- [x] **M1** — Jadikan multi-circle event write atomik (satu `db.batch` untuk semua circle dengan guard `holds()`). Fail: `src/features/calendar/services/event-service.ts:62-133`
  - **25 Dis 2026:** Dibetulkan. Semua circle ditulis dalam satu batch melalui `recordChanges()`: semuanya, atau tiada langsung.
- [x] **M2** — Validate personal refs (`circleId: null`) dalam `find()` sebelum sebarang write; tambah `PersonalEventRepository.find(ownerId, id)`. Fail: `event-service.ts:136-157`
  - **25 Dis 2026:** Dibetulkan. Senarai yang mencampurkan acara peribadi dan circle ditolak; kalendar tidak pernah menghantarnya.
- [x] **M3** — Dedupe/canonicalise `ids` dalam `find()`; tambah rate limit untuk `edit` dan `remove`. Fail: `event-service.ts:84-166`
  - **25 Dis 2026:** Dibetulkan. Acara yang disebut berkali-kali diubah sekali sahaja. Had 500 perubahan sehari.
- [x] **L13** — Hasilkan continuation item untuk overnight event (day esok, 00:00 → endsAt) supaya list/day dialog/month/overview konsisten; betulkan label/day dalam week grid. Fail: `calendar/lib/calendar.ts:139,148-160,50-53`, `week-grid.tsx:117-131`, `item-chip.tsx:52-75`, `item-details.tsx:25-34`
  - **25 Dis 2026:** Tidak perlu. Disengajakan: acara malam yang tamat selepas tengah malam milik hari ia bermula. Jadual minggu menyambungnya.
  - **Verifikasi:** Reka bentuk diterima. Residu UI kecil: blok sambungan week grid masih papar label masa asal (`20:00 – 01:00` dalam kotak 00:00–01:00) dan `ItemDetails` tunjuk tarikh hari mula (Ahad) bila diklik dari kolum Isnin; day dialog Isnin tak senaraikannya.
  - **Semakan akhir (25 Dis 2026):** Label sambungan kini `hingga 1 pagi`, dan hari esoknya menyenaraikannya dalam dialog hari (juga pada 1 hb dalam paparan bulan). Butiran kekal menunjukkan tarikh mula, dengan masa `… esoknya`: itu tarikh acara yang sebenar.
- [x] **L14** — Simpan explicit `group_id` untuk salinan multi-circle; group ikut itu (bukan `createdBy` yang boleh NULL). Fail: `calendar/lib/calendar.ts:212-229`, `schema/calendar.ts:75`
  - **25 Dis 2026:** Ditangguhkan. Penting hanya apabila akaun boleh dipadam. Ciri itu belum ada; selesaikan bersama ciri itu.
  - **Semakan akhir (25 Dis 2026):** Dibetulkan tanpa lajur baharu: salinan yang sama tanpa pencipta kini dicantumkan juga (`groupEvents`). `group_id` tidak perlu: salinan memang sengaja berpisah apabila isinya berbeza. Ada test.
- [x] **L15** — Betulkan `readEventFields` supaya field hilang jadi `null`, bukan string `"null"`. Fail: `calendar/components/event-fields.tsx:92-103`
  - **25 Dis 2026:** Dibetulkan. Medan yang tiada menjadi kosong.
- [x] **L16** — Semak `typeof` dalam `parse()` sebelum coercion; reject nilai bukan-string. Fail: `event-service.ts:179-235`
  - **25 Dis 2026:** Dibetulkan. Nilai bukan teks ditolak.

## P1 — Auth & Sesi

- [x] **M4** — `owesSecondStep` wajib true bila `platformRole IS NOT NULL AND NOT hasAuthenticator`; `confirmIfOn` ambil `platformRole` kira. Fail: `auth/repositories/live-cookie.ts:31-34`, `auth/services/second-step-service.ts:107-111`
  - **25 Dis 2026:** Dibetulkan. Super admin tanpa aplikasi pengesah sentiasa berhutang langkah kedua.
- [x] **M5** — Guard statement 2–4 dalam `changePassword` batch pada update credential berjaya. Fail: `auth/repositories/d1-auth-repository.ts:240-268`
  - **25 Dis 2026:** Dibetulkan. Setiap langkah selepas kata laluan hanya berlaku jika kata laluan itu benar-benar bertukar.
  - **Verifikasi:** Residu kecil: `changePassword` pulangkan `true` jika credential berubah walaupun update `session_tokens` 0 row (boleh ter-log keluar, bukan keselamatan).
  - **Semakan akhir (25 Dis 2026):** Residu disemak, tidak diubah: `true` itu betul kerana kata laluan memang sudah bertukar. Memulangkan `false` akan memberitahu orang itu sebaliknya.
- [x] **M6** — Condition `deleteLinks` dalam `changeEmail` pada update email berjaya. Fail: `d1-auth-repository.ts:216-238`
  - **25 Dis 2026:** Dibetulkan. Pautan dipadam hanya jika e-mel benar-benar bertukar.
- [x] **M7** — Betulkan mesej/return `changeEmail` bila target email sudah ada akaun (jangan janji link dihantar). Fail: `auth/services/auth-service.ts:265-285`, `auth/components/email-settings.tsx:38-40`
  - **25 Dis 2026:** Dibetulkan. Teks sahaja. Jawapan yang sama untuk setiap e-mel memang disengajakan, supaya akaun orang lain tidak terdedah.
- [x] **M8** — Tambah `withdrawInvitationsBy(owner, recorded)` dalam `transferOwnership`. Fail: `circles/repositories/d1-circle-repository.ts:413-431`
  - **25 Dis 2026:** Dibetulkan. Jemputan pemilik lama ditarik balik.
- [-] **M9** — Tambah `withProof` pada `finishAddingPasskeyAction` (atau bind challenge pada nonce server-side). Fail: `auth/actions/passkey-actions.ts:36-44`, `auth/services/passkey-service.ts:78-114`
  - **25 Dis 2026:** Tidak perlu. Bukan lubang. Cabaran diberi hanya selepas pengesahan, sekali guna, dan terikat pada orang itu (diuji).
- [x] **L1** — Laluan `endOtherSessionsAction` melalui `change(password, ...)` + `ownerNotice`. Fail: `auth/actions/auth-actions.ts:34-39`
  - **25 Dis 2026:** Dibetulkan. Pemilik kini diberitahu melalui e-mel. Kata laluan sengaja tidak diminta: ia mesti pantas ketika kecemasan.
- [x] **L2** — Tambah `limitByIp("reset_password", ...)` pada `resetPasswordAction`/service. Fail: `auth-actions.ts:65-67`, `auth-service.ts:376-395`
  - **25 Dis 2026:** Dibetulkan. 30 cubaan setiap 15 minit bagi satu rangkaian.
- [x] **L3** — `secure` cookie berdasarkan `NODE_ENV`/`new URL(...).protocol`; pertimbang nama `__Host-kb_session`. Fail: `auth/services/session.ts:19-27`
  - **25 Dis 2026:** Dibetulkan. `Secure` mengikut protokol sebenar, dan nama `__Host-kb_session` pada https.
- [x] **L5** — Tambah syarat `users.status = 'active'` (dan `emailVerifiedAt`) dalam `holds` untuk insert sesi (password + passkey). Fail: `d1-auth-repository.ts:99-108`, `d1-passkey-repository.ts:164-171`, `new-session.ts:22-56`
  - **25 Dis 2026:** Dibetulkan. Syarat aktif dan disahkan ada dalam `insertSession`.
- [x] **L6** — Padam `email_tokens` dalam trigger suspend; tolak `verifyEmail`/`resetPassword` untuk akaun suspended. Fail: `0000_init.sql:474-478`, `auth-service.ts:348-395`
  - **25 Dis 2026:** Dibetulkan. Trigger memadam `email_tokens`, dan pautan tidak berfungsi semasa digantung.

## P1 — DB, Skema & Operasi

- [-] **M10** — Pindahkan trigger `users_suspended` ke migration berasingan (tidak ditulis semula oleh drizzle-kit); assert kewujudannya. Fail: `migrations/0000_init.sql:474-478`
  - **25 Dis 2026:** Tidak perlu. Satu migrasi `0000_init` ialah keputusan projek. Ujian sudah gagal jika trigger hilang.
  - **Verifikasi:** Trigger masih di hujung `0000_init.sql` (baris 552); `scripts/db.test.mjs` assert kewujudannya selepas `db:up`.
- [x] **M11** — Betulkan `hasConflict` guna `IS NOT`/`coalesce` (NULL-safe) + banding free-text model/brand. Fail: `vehicles/repositories/d1-vehicle-repository.ts:121-141`
  - **25 Dis 2026:** Dibetulkan. Model dibandingkan mengikut nama, dipilih atau ditaip. Medan kosong kekal "tidak pasti", bukan percanggahan.
- [x] **M12** — Tambah filter `isActive = true` dalam `catalog.findByName`. Fail: `system/repositories/d1-catalog-repository.ts:151-180`
  - **25 Dis 2026:** Dibetulkan. Entri tidak aktif tidak dipautkan kepada kenderaan baharu; kenderaan lama mengekalkan pautannya.
- [x] **M13** — Guna `.returning()`/affected rows dalam postcode & catalog `update`/`rename`/`setActive`; map unique conflict ke domain error. Fail: `d1-postcode-repository.ts:47-72`, `d1-catalog-repository.ts:94-117`
  - **25 Dis 2026:** Dibetulkan. Poskod yang tiada kini memberi ralat. Katalog sudah menyemaknya sebelum ini.
  - **Verifikasi:** Residu kecil: `catalog.rename`/`setActive` masih pre-check + update tanpa `.returning()`; race dua admin boleh lempar unique error mentah.
  - **Semakan akhir (25 Dis 2026):** Residu dibetulkan: `rename` ialah satu `update or ignore … returning`, jadi index unik yang memutuskan. Dua serentak diuji. `setActive` tidak menyentuh nama, jadi tiada konflik unik.
- [x] **M14** — Preflight semak `DATA_KEY`/`RESEND_API_KEY`; tambah `DATA_KEY` dalam `.env.example`; strip trailing dot untuk `LOCAL_HOST`. Fail: `scripts/check-deploy.mjs:6-13`, `config/env.ts:13-33`, `.env.example`
  - **25 Dis 2026:** Dibetulkan. `secrets.required` dalam `wrangler.jsonc` menghentikan deploy. `DATA_KEY` ada dalam `.env.example`.
- [x] **L17** — Tambah CHECK `email = lower(email)` untuk `circle_invitations` dan CHECK enum untuk `circle_events`. Fail: `schema/circle.ts:89-164`
  - **25 Dis 2026:** Dibetulkan. Kedua-dua CHECK ditambah.
  - **Verifikasi:** `circle_invitations.email` lowercase + `circle_events.action` CHECK ada; `from_role`/`to_role` masih tiada CHECK SQL.
  - **Semakan akhir (25 Dis 2026):** Residu dibetulkan: CHECK untuk `from_role` dan `to_role` ditambah dalam `0000_init`. Ada test.
- [x] **L18** — Tambah index `profile_shares_user_idx`, `tasks_created_by_idx`, `tasks_completed_by_idx` (migration baru). Fail: `schema/personal.ts:89-104`, `schema/task.ts:29-37`
  - **25 Dis 2026:** Dibetulkan. Tiga index ditambah.
- [x] **L21** — Bungkus `JSON.parse` dalam `seed-superadmin` dengan try/catch; `chmodSync(CREDENTIALS.md, 0o600)` selepas tulis. Fail: `scripts/seed-superadmin.mjs:52,78-96`
  - **25 Dis 2026:** Dibetulkan. Kedua-duanya dibetulkan.
- [-] **L23** — `revokeInvitation` lookup ikut `id + circle_id` (bukan `listInvitations` unexpired). Fail: `circles/services/circle-service.ts:182-197`
  - **25 Dis 2026:** Tidak perlu. Mesej itu betul: jemputan tamat ketika halaman terbuka, dan hilang apabila dimuat semula.
- [-] **L24** — Delete `profile_shares`/`vehicle_shares` secara eksplisit dalam `dropMember` (atau assert `PRAGMA foreign_keys`). Fail: `d1-circle-repository.ts:496-520`
  - **25 Dis 2026:** Tidak perlu. D1 sentiasa menguatkuasakan foreign key, dan ujian meliputi perkongsian yang tamat.

## P2 — Hardening Keselamatan

- [x] **L4** — Reject panjang mentah sebelum normalize; rate limit IP sebelum parse (auth + event). Fail: `auth/lib/validation.ts:9-53`, `auth-service.ts:111-120,148-151,445-453`, `event-service.ts:179-235`
  - **25 Dis 2026:** Dibetulkan. Teks dipotong sebelum diproses, jadi susunan had dan semakan tidak lagi penting.
- [x] **L7** — `getMailer` baca `RESEND_API_KEY`/`MAIL_FROM` dari `getCloudflareContext().env` dalam production. Fail: `infrastructure/mail/index.ts:5-13`
  - **25 Dis 2026:** Dibetulkan. Dalam production, tetapan e-mel dibaca daripada Cloudflare sahaja.
- [-] **L8** — `getSecretBox` fail closed kecuali flag dev eksplisit (buang fallback key awam berdasarkan `NODE_ENV` sahaja). Fail: `infrastructure/security/index.ts:8-16`
  - **25 Dis 2026:** Tidak perlu. Tidak boleh berlaku: setiap build Cloudflare berjalan dengan `NODE_ENV=production`.
- [-] **L9** — Redact token dalam `ConsoleMailer`, atau hadkan kepada flag dev. Fail: `infrastructure/mail/mailer.ts:62-66`
  - **25 Dis 2026:** Tidak perlu. Sama seperti L8.
- [x] **L10** — Betulkan `networkOf` untuk IPv6 (hanya `::ffff:`/`::` sebenar); elak fallback `"unknown"` kongsi bucket. Fail: `auth/lib/network.ts:5-23`, `auth/services/client-ip.ts:6-7`
  - **25 Dis 2026:** Dibetulkan. IPv4 dalam IPv6 dikenali dengan betul. `"unknown"` kekal: Cloudflare sentiasa menghantar alamat.
  - **Verifikasi:** `client-ip.ts` masih fallback `"unknown"` (didokumen); `networkOf` ada test.
- [-] **L11** — Buang `/ hadkan` global cleanup `DELETE` dari `RateLimiter.allow()` hot path. Fail: `infrastructure/database/rate-limiter.ts:14-28`
  - **25 Dis 2026:** Tidak perlu. `resets_at` ada index, jadi pembersihan hanya menyentuh row yang tamat, sekali sahaja setiap satu.
- [x] **L12** — Samakan kos dummy `verifyNothing` dengan hash legacy scrypt (atau migrate hash legacy). Fail: `auth/lib/password.ts:30-62`
  - **25 Dis 2026:** Dibetulkan. Hash lama kini mengambil masa sekurang-kurangnya sama.
- [x] **L19** — Unique index nama authenticator; batch `renewBackupCodes` spend+replace; batch connect+pass. Fail: `auth/services/second-step-service.ts:77-81,119-152,182-195`
  - **25 Dis 2026:** Dibetulkan. Nama peranti unik dalam pangkalan data. Selebihnya hanya menghabiskan satu kod jika gagal di tengah jalan.
  - **Verifikasi:** Residu kecil: `renewBackupCodes` masih `spendCode()` kemudian `replaceBackupCodes()` (dua concurrent renew → set pertama invalid); `addAnother` boleh habiskan kod jika insert conflict.
  - **Semakan akhir (25 Dis 2026):** Residu disemak, tidak diubah: dua permintaan perlukan dua kod sah daripada orang yang sama, dan set terakhir yang sah. Kod aplikasi yang terpakai diganti dalam 30 saat. Tiada pintu terbuka.
- [x] **L25** — Tambah `ownerId`/`circleId` pada predikat repo kenderaan; pilih kolum selamat dalam `listShared`. Fail: `vehicles/repositories/d1-vehicle-repository.ts:82-99,143-208`, `vehicles/services/vehicle-service.ts:251-257`
  - **25 Dis 2026:** Dibetulkan. Nombor casis dan enjin tidak lagi dibaca untuk circle. Pemilik tetap disemak dalam service.
  - **Verifikasi:** `listShared` pilih null chassis/engine di SQL; repo masih guna `id` sahaja, owner/circle check kekal di service.
  - **Semakan akhir (25 Dis 2026):** Residu disemak, tidak diubah: pemilik kenderaan tidak pernah bertukar, jadi predikat tambahan tidak boleh gagal selepas semakan service. Perkongsian dikawal oleh FK keahlian.

## P2 — Produk & Kualiti

- [x] **L20** — Selaraskan website copy dengan kod: password prompt, skop lockout, butiran event dalam history, e-mel penjemput, nama pemilik dalam ralat plat. Fail: `website/components/security-section.tsx:22-30`, `privacy-article.tsx:49-52,55-59,80-86`, `vehicle-service.ts:142-151`, `event-service.ts:168-177`, `circle-service.ts:172`
  - **25 Dis 2026:** Dibetulkan. Teks laman web dan dasar privasi dibetulkan.
- [x] **L22** — Tambah `src/app/global-error.tsx` dan `src/app/(app)/error.tsx`.
  - **25 Dis 2026:** Dibetulkan. `global-error.tsx` dan `(app)/error.tsx` ditambah. (`retry` sah dalam Next 16.5.)

## P3 — Info / Hardening Lanjutan

- [ ] **I1** — Review CSP `script-src 'unsafe-inline'` (kekal text nodes; pertimbang hash/nonce). Fail: `next.config.ts:8-17`
  - **25 Dis 2026:** Ditangguhkan. Perlu keputusan: menyekat skrip sebaris bermakna setiap halaman dibina semula pada setiap lawatan.
  - **Semakan akhir (25 Dis 2026):** Disemak semula: tiada HTML mentah daripada pengguna dirender. Nonce memerlukan setiap halaman dibina pada setiap lawatan. Menunggu keputusan pemilik; cadangan: kekalkan.
- [-] **I2** — Dokumen/ubah `staticAssetsIncrementalCache` sebelum aktifkan ISR. Fail: `open-next.config.ts`
  - **25 Dis 2026:** Tidak perlu. Tiada halaman yang dimuat semula secara berkala. Konfigurasi sudah menerangkannya; log ralatnya tidak menjejaskan apa-apa.
- [-] **I3** — Cipta `src/infrastructure/database/rollbacks/` + rollback SQL untuk migration baru. Fail: `scripts/db.mjs:19,143-147`
  - **25 Dis 2026:** Tidak perlu. Folder diperlukan hanya pada migrasi kedua, dan `db:down` memberitahunya.
- [x] **I4** — Asingkan bucket rate limit passkey `startLogin` vs `finishLogin`. Fail: `auth/services/passkey-service.ts:201-214`
  - **25 Dis 2026:** Dibetulkan. Had mula dan tamat diasingkan.
- [-] **I5** — Gabungkan passkey `signCount` update + `insertSession` dalam satu batch. Fail: `auth/repositories/d1-passkey-repository.ts:146-172`
  - **25 Dis 2026:** Tidak perlu. Jika sesi gagal dibuat, passkey itu masih boleh digunakan sekali lagi.
- [-] **I6** — Kuatkan CHECK `calendar_events` (`trim` newline + julat tahun). Fail: `schema/calendar.ts:32-64`
  - **25 Dis 2026:** Tidak perlu. Service sudah membuang baris kosong dan menyemak tahun.

---

## Verifikasi ciri baharu (25 Dis 2026)

- [x] **Lists** (`src/features/lists`) (**ciri ini dibuang pada 25 Dis 2026**; kod terakhir dalam commit `ec694f7`) — tenant/role via `holds(actor)` SQL, `id` item UUID + `on conflict do nothing` (retry idempotent), personal owner-scoped; nota kecil: `rename` untuk mana-mana helper (konsisten dengan edit item; `remove` guna `canRemoveList`).
- [x] **Avatar/R2** (`src/app/avatars/[avatarId]/route.ts`, `src/infrastructure/storage`, `avatar-service.ts`) — bucket private, route semak sesi + `canSee`, JPEG magic + 800 KB + rate limit 20/hari, id baharu setiap tukar, fail lama dipadam, `avatar_id` unique.
- [x] **Personal tasks** — owner-scoped, optimistic concurrency, `completeOnce` batch, cleanup selepas 30 hari.
- [x] **Repeat tasks/events** — diuji termasuk 29 Feb dan sempadan tahun (293 test lulus).
- [x] **Akaun & Data saya** (`src/features/account`, `/my-data`, `/system/users`, `/system/circles`) — route semak sesi + `sec-fetch-site` + had 5/jam; eksport HTML escape + CSP `default-src 'none'`; padam akaun perlu password + 2FA; SQL guard `mayGo` + audit `system_events`; `system_events` FK `set null`.
  - **Nota verifikasi (25 Dis 2026):** gambar dipadam sebelum guarded DB delete terakhir; race sempit (peranan/ownership berubah serentak) boleh tinggalkan akaun tanpa gambar — tiada kesan pada data keluarga.
  - **Dibetulkan (25 Dis 2026):** race itu disahkan dengan ujian pada kod lama (akaun kekal, gambar hilang, dan circle sendiri tertutup). Kini satu batch menyemak semula, memadam akaun serta circle sendiri, dan mencatat gambar dalam `file_erasures`; jika ditolak, tiada apa-apa berubah. Fail dipadam selepas itu, dan catatannya hanya hilang apabila fail sudah dipadam. Yang gagal atau terhenti di tengah jalan dicuba lagi (`eraseFiles`) oleh pemadaman akaun seterusnya dan apabila `/system/users` dibuka. Ujian: `account.test.ts`.

---

## Definisi siap

- [x] Semua item P1 audit asal siap + test cover untuk setiap fix (terutama calendar multi-circle & auth batch).
- [x] `npm run typecheck` lulus.
- [x] `npm run lint` lulus.
- [x] `npm test` lulus (semua test, 293/293).
- [x] `vulnerable.md` dikemas kini — tanda item yang siap/berubah.
- [x] Verifikasi bebas (25 Dis 2026) selesai — 31 `[x]` disahkan, 12 `[-]` diterima, 2 ditangguh; residu kecil dicatat.
- [x] Semakan akhir (25 Dis 2026): L14 dan residu L13, L17, M13 dibetulkan; residu M5, L19, L25 tidak perlu diubah. Tinggal **I1**, yang memerlukan keputusan.
- [x] Semakan penuh kedua (25 Dis 2026): semua **M15–M20** dan **L26–L49** diselesaikan atau diterima dengan justifikasi.

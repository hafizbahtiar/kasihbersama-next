# TODO — Fix Findings

Rujukan penuh: [vulnerable.md](./vulnerable.md)

Status: `[ ]` belum · `[x]` siap
Static check selepas setiap perubahan: `npm run typecheck`, `npm run lint`, `npm test`

---

## P1 — Integriti Calendar

- [ ] **M1** — Jadikan multi-circle event write atomik (satu `db.batch` untuk semua circle dengan guard `holds()`). Fail: `src/features/calendar/services/event-service.ts:62-133`
- [ ] **M2** — Validate personal refs (`circleId: null`) dalam `find()` sebelum sebarang write; tambah `PersonalEventRepository.find(ownerId, id)`. Fail: `event-service.ts:136-157`
- [ ] **M3** — Dedupe/canonicalise `ids` dalam `find()`; tambah rate limit untuk `edit` dan `remove`. Fail: `event-service.ts:84-166`
- [ ] **L13** — Hasilkan continuation item untuk overnight event (day esok, 00:00 → endsAt) supaya list/day dialog/month/overview konsisten; betulkan label/day dalam week grid. Fail: `calendar/lib/calendar.ts:139,148-160,50-53`, `week-grid.tsx:117-131`, `item-chip.tsx:52-75`, `item-details.tsx:25-34`
- [ ] **L14** — Simpan explicit `group_id` untuk salinan multi-circle; group ikut itu (bukan `createdBy` yang boleh NULL). Fail: `calendar/lib/calendar.ts:212-229`, `schema/calendar.ts:75`
- [ ] **L15** — Betulkan `readEventFields` supaya field hilang jadi `null`, bukan string `"null"`. Fail: `calendar/components/event-fields.tsx:92-103`
- [ ] **L16** — Semak `typeof` dalam `parse()` sebelum coercion; reject nilai bukan-string. Fail: `event-service.ts:179-235`

## P1 — Auth & Sesi

- [ ] **M4** — `owesSecondStep` wajib true bila `platformRole IS NOT NULL AND NOT hasAuthenticator`; `confirmIfOn` ambil `platformRole` kira. Fail: `auth/repositories/live-cookie.ts:31-34`, `auth/services/second-step-service.ts:107-111`
- [ ] **M5** — Guard statement 2–4 dalam `changePassword` batch pada update credential berjaya. Fail: `auth/repositories/d1-auth-repository.ts:240-268`
- [ ] **M6** — Condition `deleteLinks` dalam `changeEmail` pada update email berjaya. Fail: `d1-auth-repository.ts:216-238`
- [ ] **M7** — Betulkan mesej/return `changeEmail` bila target email sudah ada akaun (jangan janji link dihantar). Fail: `auth/services/auth-service.ts:265-285`, `auth/components/email-settings.tsx:38-40`
- [ ] **M8** — Tambah `withdrawInvitationsBy(owner, recorded)` dalam `transferOwnership`. Fail: `circles/repositories/d1-circle-repository.ts:413-431`
- [ ] **M9** — Tambah `withProof` pada `finishAddingPasskeyAction` (atau bind challenge pada nonce server-side). Fail: `auth/actions/passkey-actions.ts:36-44`, `auth/services/passkey-service.ts:78-114`
- [ ] **L1** — Laluan `endOtherSessionsAction` melalui `change(password, ...)` + `ownerNotice`. Fail: `auth/actions/auth-actions.ts:34-39`
- [ ] **L2** — Tambah `limitByIp("reset_password", ...)` pada `resetPasswordAction`/service. Fail: `auth-actions.ts:65-67`, `auth-service.ts:376-395`
- [ ] **L3** — `secure` cookie berdasarkan `NODE_ENV`/`new URL(...).protocol`; pertimbang nama `__Host-kb_session`. Fail: `auth/services/session.ts:19-27`
- [ ] **L5** — Tambah syarat `users.status = 'active'` (dan `emailVerifiedAt`) dalam `holds` untuk insert sesi (password + passkey). Fail: `d1-auth-repository.ts:99-108`, `d1-passkey-repository.ts:164-171`, `new-session.ts:22-56`
- [ ] **L6** — Padam `email_tokens` dalam trigger suspend; tolak `verifyEmail`/`resetPassword` untuk akaun suspended. Fail: `0000_init.sql:474-478`, `auth-service.ts:348-395`

## P1 — DB, Skema & Operasi

- [ ] **M10** — Pindahkan trigger `users_suspended` ke migration berasingan (tidak ditulis semula oleh drizzle-kit); assert kewujudannya. Fail: `migrations/0000_init.sql:474-478`
- [ ] **M11** — Betulkan `hasConflict` guna `IS NOT`/`coalesce` (NULL-safe) + banding free-text model/brand. Fail: `vehicles/repositories/d1-vehicle-repository.ts:121-141`
- [ ] **M12** — Tambah filter `isActive = true` dalam `catalog.findByName`. Fail: `system/repositories/d1-catalog-repository.ts:151-180`
- [ ] **M13** — Guna `.returning()`/affected rows dalam postcode & catalog `update`/`rename`/`setActive`; map unique conflict ke domain error. Fail: `d1-postcode-repository.ts:47-72`, `d1-catalog-repository.ts:94-117`
- [ ] **M14** — Preflight semak `DATA_KEY`/`RESEND_API_KEY`; tambah `DATA_KEY` dalam `.env.example`; strip trailing dot untuk `LOCAL_HOST`. Fail: `scripts/check-deploy.mjs:6-13`, `config/env.ts:13-33`, `.env.example`
- [ ] **L17** — Tambah CHECK `email = lower(email)` untuk `circle_invitations` dan CHECK enum untuk `circle_events`. Fail: `schema/circle.ts:89-164`
- [ ] **L18** — Tambah index `profile_shares_user_idx`, `tasks_created_by_idx`, `tasks_completed_by_idx` (migration baru). Fail: `schema/personal.ts:89-104`, `schema/task.ts:29-37`
- [ ] **L21** — Bungkus `JSON.parse` dalam `seed-superadmin` dengan try/catch; `chmodSync(CREDENTIALS.md, 0o600)` selepas tulis. Fail: `scripts/seed-superadmin.mjs:52,78-96`
- [ ] **L23** — `revokeInvitation` lookup ikut `id + circle_id` (bukan `listInvitations` unexpired). Fail: `circles/services/circle-service.ts:182-197`
- [ ] **L24** — Delete `profile_shares`/`vehicle_shares` secara eksplisit dalam `dropMember` (atau assert `PRAGMA foreign_keys`). Fail: `d1-circle-repository.ts:496-520`

## P2 — Hardening Keselamatan

- [ ] **L4** — Reject panjang mentah sebelum normalize; rate limit IP sebelum parse (auth + event). Fail: `auth/lib/validation.ts:9-53`, `auth-service.ts:111-120,148-151,445-453`, `event-service.ts:179-235`
- [ ] **L7** — `getMailer` baca `RESEND_API_KEY`/`MAIL_FROM` dari `getCloudflareContext().env` dalam production. Fail: `infrastructure/mail/index.ts:5-13`
- [ ] **L8** — `getSecretBox` fail closed kecuali flag dev eksplisit (buang fallback key awam berdasarkan `NODE_ENV` sahaja). Fail: `infrastructure/security/index.ts:8-16`
- [ ] **L9** — Redact token dalam `ConsoleMailer`, atau hadkan kepada flag dev. Fail: `infrastructure/mail/mailer.ts:62-66`
- [ ] **L10** — Betulkan `networkOf` untuk IPv6 (hanya `::ffff:`/`::` sebenar); elak fallback `"unknown"` kongsi bucket. Fail: `auth/lib/network.ts:5-23`, `auth/services/client-ip.ts:6-7`
- [ ] **L11** — Buang `/ hadkan` global cleanup `DELETE` dari `RateLimiter.allow()` hot path. Fail: `infrastructure/database/rate-limiter.ts:14-28`
- [ ] **L12** — Samakan kos dummy `verifyNothing` dengan hash legacy scrypt (atau migrate hash legacy). Fail: `auth/lib/password.ts:30-62`
- [ ] **L19** — Unique index nama authenticator; batch `renewBackupCodes` spend+replace; batch connect+pass. Fail: `auth/services/second-step-service.ts:77-81,119-152,182-195`
- [ ] **L25** — Tambah `ownerId`/`circleId` pada predikat repo kenderaan; pilih kolum selamat dalam `listShared`. Fail: `vehicles/repositories/d1-vehicle-repository.ts:82-99,143-208`, `vehicles/services/vehicle-service.ts:251-257`

## P2 — Produk & Kualiti

- [ ] **L20** — Selaraskan website copy dengan kod: password prompt, skop lockout, butiran event dalam history, e-mel penjemput, nama pemilik dalam ralat plat. Fail: `website/components/security-section.tsx:22-30`, `privacy-article.tsx:49-52,55-59,80-86`, `vehicle-service.ts:142-151`, `event-service.ts:168-177`, `circle-service.ts:172`
- [ ] **L22** — Tambah `src/app/global-error.tsx` dan `src/app/(app)/error.tsx`.

## P3 — Info / Hardening Lanjutan

- [ ] **I1** — Review CSP `script-src 'unsafe-inline'` (kekal text nodes; pertimbang hash/nonce). Fail: `next.config.ts:8-17`
- [ ] **I2** — Dokumen/ubah `staticAssetsIncrementalCache` sebelum aktifkan ISR. Fail: `open-next.config.ts`
- [ ] **I3** — Cipta `src/infrastructure/database/rollbacks/` + rollback SQL untuk migration baru. Fail: `scripts/db.mjs:19,143-147`
- [ ] **I4** — Asingkan bucket rate limit passkey `startLogin` vs `finishLogin`. Fail: `auth/services/passkey-service.ts:201-214`
- [ ] **I5** — Gabungkan passkey `signCount` update + `insertSession` dalam satu batch. Fail: `auth/repositories/d1-passkey-repository.ts:146-172`
- [ ] **I6** — Kuatkan CHECK `calendar_events` (`trim` newline + julat tahun). Fail: `schema/calendar.ts:32-64`

---

## Definisi siap

- [ ] Semua item P1 siap + test cover untuk setiap fix (terutama calendar multi-circle & auth batch).
- [ ] `npm run typecheck` lulus.
- [ ] `npm run lint` lulus.
- [ ] `npm test` lulus (semua test).
- [ ] `vulnerable.md` dikemas kini — tanda item yang siap/berubah.

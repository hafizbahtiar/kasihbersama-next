# Kasih Bersama

Families run their shared life in one place: who does what, for whom, and by when. Caring for
someone is one part of it, not the whole app.
Full-stack Next.js 16 app on Cloudflare Workers, with a D1 database through Drizzle.
Needs Node 22.18 or newer.

```bash
cp .env.example .env
npm install
npm run db:up
npm run db:seed:system
npm run dev
```

Without a mail account, `npm run dev` prints each email's link in the terminal. When Mailpit is
running (EnvKit has it), the whole email is also in its inbox at <http://localhost:8025>.

| Command                      | Does                                                                      |
| ---------------------------- | ------------------------------------------------------------------------- |
| `npm run lint`               | ESLint                                                                    |
| `npm run typecheck`          | Route types and TypeScript                                                |
| `npm test`                   | Tests, against a throwaway local D1                                       |
| `npm run db:generate`        | Writes a migration from changes to the schema                             |
| `npm run db:up`              | Applies migrations to the local database                                  |
| `npm run db:status`          | Lists local migrations still to apply                                     |
| `npm run db:down`            | Undoes the last migration, locally                                        |
| `npm run db:reset`           | Empties the local database and builds it again                            |
| `npm run db:backup`          | Saves the local database and pictures in `backups/`                       |
| `npm run db:restore`         | Puts a copy back: `-- backups/<file>.sqlite`                              |
| `npm run db:seed:superadmin` | Makes a super admin: `-- --email <email> --name <name>`                   |
| `npm run db:seed:system`     | Fills vehicle brands, models, variants and postcodes                      |
| `npm run build:cloudflare`   | Builds for Cloudflare, and stops if a key from `.env` is in the build     |
| `npm run preview`            | Builds, then runs the app in the local Cloudflare runtime. Sends no email |
| `npm run deploy`             | Builds and deploys to Cloudflare                                          |

A plain `db:` command is always for the local database. The live one has its own names, and
each command says which database it is using:

| Live database                        | Does                                                                   |
| ------------------------------------ | ---------------------------------------------------------------------- |
| `npm run db:up:remote`               | Applies migrations                                                     |
| `npm run db:status:remote`           | Lists migrations still to apply                                        |
| `npm run db:backup:remote`           | Saves the live database and pictures in `backups/`                     |
| `npm run db:restore:pictures:remote` | Puts back pictures the live site lost: `-- backups/live-<date>.sqlite` |
| `npm run db:seed:system:remote`      | Fills vehicle brands, models, variants and postcodes                   |
| `npm run secrets:push:remote`        | Sends the keys in `.env` to the live site                              |
| `npm run db:seed:superadmin:remote`  | Makes a super admin: `-- --email <email> --name <name>`                |

`db:down`, `db:reset` and `db:restore` ask first, save a backup, and never touch the live
database. Undoing any migration but the first needs its SQL in
`src/infrastructure/database/rollbacks/<same name>.sql`. Git ignores `backups/`: the copies
hold real data.

Each backup is one file with the database and the profile pictures, and restoring replaces both.

`db:backup:remote` makes the same kind of file, named `live-<date>.sqlite`. It only reads, but the
live site waits for a moment while Cloudflare copies the database. Cloudflare can take the live
database back to any minute of the last 30 days (`npx wrangler d1 time-travel --help`), but not the
pictures. `db:restore:pictures:remote` puts those back, only the ones that are missing and that
someone's account or receipt still has. `db:restore` opens a live copy on this Mac, but secrets
encrypted with the live `DATA_KEY` cannot be read here. Delete live copies older than 30 days:
people may have erased their data since. The command lists them.

Copy each backup somewhere else too: a backup on the same Mac is lost with the Mac. Keep it private.
`npm run dev` encrypts authenticator secrets with a fixed key in the code, so there is no key to
save, but anyone with the file and the code can read them.

Locally, the seed makes a password and writes it to `CREDENTIALS.md`, which Git ignores. It
never replaces a password that is already set. With `:remote` it sets none: the super
admin chooses one through "Lupa kata laluan".

Either way, they connect an authenticator app the first time they log in. Every later login
asks for its code. Up to five devices can be connected, so a second one is the best
protection against a lost phone. Anyone who loses all of them and the backup codes needs
this, after you have made sure it is really them. A super admin then connects a new app, and
everyone else logs in with only the password (`--local` for the local database):

```bash
npx wrangler d1 execute DB --remote --command "DELETE FROM authenticators WHERE user_id = (SELECT id FROM users WHERE email = '<email>')"
```

## What works today

| Feature     | Does                                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------ |
| `website`   | Public home page, privacy policy and terms                                                       |
| `auth`      | Register, log in, reset or change password, change email, two-step login, passkeys               |
| `circles`   | Family circles, invitations, four roles, handing over ownership, history                         |
| `persons`   | Profiles of the family, with or without an account                                               |
| `tasks`     | What needs doing, once or every week, month or year, for whom, by when, by whom                  |
| `calendar`  | One calendar of all that has a date, in every circle and for oneself, with public holidays       |
| `profile`   | A person's own name, phone, birth date and addresses; circles see what they allow                |
| `vehicles`  | A person's own vehicles, their papers and services, and which circle sees what                   |
| `reminders` | The bell in the header: what is late, due today or soon, worked out from stored dates            |
| `system`    | Brands, models, variants, postcodes and which AI model does what, which only super admins change |
| `plans`     | What someone may have, such as three circles, ready for paid plans later                         |
| `shell`     | The frame around signed-in pages: sidebar, header and content card                               |

Anyone can turn on a second login step under "Keselamatan" in the account menu: a code from
an authenticator app on any of up to five devices. Super admins must use it. Every change
there is emailed to the owner. On the same page they can add passkeys, up to three, which replace
typing the password but not the second step. Adding one goes straight to the device's own prompt
within 10 minutes of signing in, and asks for the password and code first after that. A passkey only works on the address in `APP_URL`, so one made
on `.test` is no use on the live site. Resetting the password removes them all. Google login, a mobile
API and circles' own API keys have tables but no code yet.

Super admins see "Sistem" in the sidebar. "Pengguna" suspends an account: every login of theirs
ends at once, they are told by email, and nothing is deleted. Super admins cannot be suspended.
An owner who deletes a circle types its name, and it is erased at once with its pictures. "Circle dipadam"
lists only those closed before that worked this way, and erases them.
Neither page shows what people keep in the app.

Anyone else can end their own account in "Keselamatan", under "Akaun", and download everything of
theirs first, as one HTML file with the pictures inside (`/my-data`). Deleting asks for the password,
and the code when two-step login is on. It is refused while they own a circle with other members.
Super admins cannot be deleted. `src/features/account` holds both. Pictures that cannot be deleted at that
moment stay noted in `file_erasures`, and are tried again when the next account or circle is deleted or a super admin opens "Pengguna".

Super admins also change the system's lists under "Sistem". Nothing in those lists is
deleted, only switched off, so vehicles that already use a brand keep it. `npm run
db:seed:system` (`db:seed:system:remote` for the live database) fills them from `scripts/data`, and
running it again only adds what is missing. Brands and models are counted from JPJ
registrations, 2000 to 2026, and postcodes are MCMC's list, both published at
[data.gov.my](https://data.gov.my) under CC BY 4.0. That data has no motorcycle models and no
variants. `variants.json` is a separate list of variant names for the common cars, gathered from
makers' sites, Wikipedia and launch news; it is not complete, and a super admin adds the rest.
Anything not listed can still be typed.

## Structure

```
src/
  app/              Routes only: a page picks feature components and lays them out
  features/<name>/  One business area, complete in one folder
  infrastructure/   database/ (schema, migrations, client), storage/ (files in R2), mail/ and security/
  shared/           UI kit, hooks and helpers that know nothing about features
  config/           Environment variables
```

Routes are grouped by who sees them: `(website)` is public, `(auth)` holds login and
account recovery, and `(app)` needs a signed-in user. Each page inside `(app)` calls
`requireUser()` itself; its layout only adds the frame. Someone still logged in who
opens `/login` or `/register` goes straight on, to their page or the second step.

Each part of a circle has its own address, such as `/circles/<id>/tasks`; `/circles/<id>` is its
overview. The sidebar lists five pages per circle and opens one circle at a time. Related parts are
tabs on one page, such as invitations beside members. `src/features/circles/lib/sections.ts` names them,
groups them and says who may open them.
Each person drags their circles into their own order, saved in `circle_members.position`.

Finishing a task that repeats leaves a finished copy, which can be reopened, and moves the task to its
next date. Weekly ones skip days already missed; a missed month or year still has to be done
(`src/features/tasks/lib/repeat.ts`).

A bill is a task with `isBill`. It needs a date, the bell shows it seven days before (also to those
who could take it when nobody has), and finishing it asks how much was paid. The finished copy is
the payment. A receipt (`isReceipt`) is a bill paid the moment it is added, and is never listed as a
task. "Belanja" (`/circles/<id>/payments`, and `/spending` for one's own) adds both up by month and type
(`src/features/tasks/lib/categories.ts`). Pictures of receipts are in the bucket at `receipts/circles/<circle>/<id>.jpg` or
`receipts/users/<person>/<id>.jpg`, as JPEG of 95% quality and at most 2000 pixels,
served by `src/app/receipts` to those who may see the payment.

A receipt may list its items (`items`, saved as a whole with it), but its own total is what counts.
Its `details` follow LHDN's e-invoice: the seller's TIN, SSM and SST numbers, the receipt's number, payment mode,
discount, service charge, every tax with its type, rate and amount, rounding and the link in LHDN's QR code. Codes are LHDN's own
(`lib/lhdn-codes.ts`, from [sdk.myinvois.hasil.gov.my](https://sdk.myinvois.hasil.gov.my/codes/)). Totals before
tax are worked out, not stored. No receipt is sent to or fetched from LHDN.

The app follows the buyer's side of an e-invoice (`lib/e-invoice.ts`), from LHDN's
[e-Invoice Guideline 4.8](https://www.hasil.gov.my/wp-content/uploads/IRBM-e-Invoice-Guideline.pdf) and
[Specific Guideline 4.10](https://www.hasil.gov.my/wp-content/uploads/IRBM-e-Invoice-Specific-Guideline.pdf):
ask the seller within the month of the purchase, check what arrives, and ask for its rejection in the MyInvois
portal within 72 hours of its validation. `details.eInvoiceStep` holds the step, and the bell speaks of a
"wanted" one in the last seven days of the month. Issuing is not included: a person who runs no business is
exempt (Guideline 1.6.1). E-invoices are not imported:
that needs each taxpayer's own client secret, and LHDN says its list of recent documents is for troubleshooting only.

The buyer's own details, personal or of a business, are in `tax_profiles`
(Profil saya > Maklumat cukai), with the TIN and identity number encrypted by `DATA_KEY`. They are copied by hand to a seller,
from there or from a saved receipt. A business needs only its name to begin with. Private bills and receipts can be marked for one
("Belanja ini untuk"), and each one has pages of its own (`/businesses/<id>`), listed in the sidebar like a circle's, with its own types and total, unpaid bills, its sales (`src/features/sales`), an estimated profit, its customers (`src/features/customers`), whom a sale can name, and a file for each year
(`/my-data?business=&year=`) that opens in any browser, with the pictures inside. "Imbas QR" on a saved receipt looks in its picture first, then with the camera,
all on the device (`src/shared/lib/read-qr.ts`). LHDN's own code marks the e-invoice as received and keeps its link;
any other https address is shown before it is opened, as it may be the shop's form (`lib/e-invoice-qr.ts`).
"Semak dengan LHDN" asks LHDN's [Validate Taxpayer's TIN](https://sdk.myinvois.hasil.gov.my/einvoicingapi/01-validate-taxpayer-tin/)
whether the two numbers belong together (`src/infrastructure/lhdn`). It does not check the name. The answer is kept until a
number changes, and one person can ask 10 times a day. It needs a client id and secret, made in the MyInvois portal
under "View and Register ERP": set `MYINVOIS_CLIENT_ID` and `MYINVOIS_CLIENT_SECRET` in `.env`, and send them to the live site with `npm run secrets:push:remote`. Without them the button is hidden. For LHDN's sandbox, which has its own
keys, also set `MYINVOIS_API_URL=https://preprod-api.myinvois.hasil.gov.my`; its keys are then never sent to the live site. Ask LHDN whether an app that issues no
invoices may use it before other people join.

"Baca resit" sends the picture to AI, which only fills in the form. Features ask `getAiModel("<use>")` (`src/infrastructure/ai/index.ts`) and never name a provider. Super admins
choose the provider, model and reasoning of each use, or switch it off, under "Model AI" (`/system/ai`,
table `ai_settings`), and can test a model there first. Opening the model list asks every model for one word, and "Semak model" only the chosen
one, together at most 100 questions a day. What is on offer, with its prices, is a list in
`src/infrastructure/ai/models.ts`, copied from commandcode.ai: update it there when it changes. The default is
CommandCode with `deepseek/deepseek-v4.1-flash`, not thinking. Every request carries `x-cmd-zdr: 1`, so the
provider may not keep or train on it. Set `COMMANDCODE_API_KEY` in `.env`, and send it to the live site with `npm run secrets:push:remote`. Without it, only reading is off. One person can read 20
receipts a day, and everyone together 300 (`receipt-reader.ts`).
Nothing is paid through the app.

Pressing a row of a table opens that record: its page if it has one, such as a vehicle, or a dialog
with every column. A vehicle's page has tabs for its details, services and sharing.

The sidebar can be dragged wider or narrower (double-click its edge to reset), and closed to
icons with the button in the header or Ctrl/Cmd+B. Cookies remember both. On phones it opens
as a sheet.

Imports go one way: `app` → `features` → `infrastructure` and `shared`. ESLint rejects
the reverse.

## Adding a feature

Copy the shape of `src/features/auth`. Add only the folders the feature needs:

| Folder           | Holds                                                                   |
| ---------------- | ----------------------------------------------------------------------- |
| `types/`         | The feature's own types                                                 |
| `repositories/`  | The interface, and the class that queries D1                            |
| `services/`      | The feature's rules. `index.ts` is the one place that picks the classes |
| `actions/`       | Server actions: what the screens may call                               |
| `components/`    | The screens                                                             |
| `hooks/`, `lib/` | Browser state, and small pure helpers                                   |

Calls go one way: `components` → `actions` → `services` → `repositories` →
`infrastructure`. The full rules, including those for the UI and the database, are in
[AGENTS.md](AGENTS.md). Files that tests load import each other by relative path with `.ts`,
because Node runs them without a bundler.

## First deploy

Cloudflare is production only; development and testing stay on this computer. `kasihbersama.com` still shows an older
information page, which the first deploy replaces. Run it in a terminal: there it asks first, elsewhere it does not.

1. The live database and the private picture bucket exist, both named `kasihbersama`. In another Cloudflare account,
   make them with `npx wrangler d1 create kasihbersama` and `npx wrangler r2 bucket create kasihbersama`, and change
   `database_id` in `wrangler.jsonc`. Leave `preview_database_id` as it is: it names the local database's file.
2. `wrangler.jsonc` holds the address (`routes` and `APP_URL`: change both together) and the sender (`MAIL_FROM`),
   whose domain must be verified in Resend. Fill in `RESEND_API_KEY` in `.env`,
   with the other keys the site should have, and run `npm run secrets:push:remote`. Run it again after
   changing a key. It skips empty ones, and never sends `DATA_KEY`.
   Then `openssl rand -base64 32 | npx wrangler secret put DATA_KEY`: it encrypts
   authenticator secrets, and without it nobody using one can log in. Changing it later
   means each of them must connect their app again, with the command above.
3. `npm run db:up:remote`, `npm run db:seed:system:remote`, then `npm run deploy`. It stops if `APP_URL` or
   `MAIL_FROM` is missing or local, or if one of the two secrets is not set.

Password hashing needs the Workers Paid plan: the free plan's CPU limit is too low.

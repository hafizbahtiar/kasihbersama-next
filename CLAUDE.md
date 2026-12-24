# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

The rules for UI, code structure, database and security are binding, and live in one place:

@AGENTS.md

## Commands

`README.md` lists every command. The ones used all the time:

```bash
npm run dev          # also at https://kasihbersama-next.test through the local proxy
npm run lint         # includes the import directions and React Compiler rules
npm run typecheck
npx prettier --check src AGENTS.md README.md CLAUDE.md
npm test
node --test src/features/tasks/services/task-service.test.ts   # one file
node --test --test-name-pattern="viewer" 'src/features/**/*.test.ts'
npm run preview      # production build in the local Cloudflare runtime
```

- Tests use Node's own runner, without a bundler, against a throwaway local D1. Do not run them
  beside a build: they fail for lack of time.
- A page can pass types and lint and still crash, such as when a server component calls a function
  from a `"use client"` file. Open the real page too.
- `npm run deploy` and every `:remote` command touch the live site or database: only when asked.

## How a request flows

- Reading: a page in `src/app/(app)` calls `requireUser` (or `openSection` for a circle, which also
  checks membership and role), asks a service, and passes plain data to components.
- Writing: component → `unwrap(action(...))` → server action → service → repository. Actions never
  throw across the wire: they answer with an `ActionResult`, and `unwrap` turns a failure into an
  `AppError` whose code `messageForError` puts in words.
- Circle changes go through `recordChange()` in `src/features/circles/repositories`. It writes the history row and
  checks the actor's role again in the same batch, so someone who has just lost a role cannot finish
  a change. Services check first for a clear message; the SQL is what guards.
- Services take their repositories through the constructor, and `services/index.ts` wires them. Tests
  build the service with the real D1 repository, so they cover the SQL as well.
- `buildCalendar` gathers events, tasks, shifts and vehicle dates for both calendars; it stores nothing.
- Runtime values come from the Cloudflare environment. In production the site address is only the
  `APP_URL` set there, never the one in `.env`.

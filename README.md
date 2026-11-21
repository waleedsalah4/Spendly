# Spendly

A personal, fully local expense tracker for Android, built with Expo and React Native.
English and Arabic (RTL) from the first screen. No accounts, no network, no analytics —
data lives in SQLite on the device.

The feature reference and roadmap are in `plans/spendly-plan.md`; implemented decisions are
recorded in `DECISIONS/DECISIONS.md`.

## Status

Milestone 1 (foundation) is in place:

- Expo Router tab shell (Today / Budget / Reports / Settings) with placeholders.
- SQLite database with a forward-only migration system, seed categories (EN/AR) and settings.
- Theme (light/dark/system) and language (system/EN/AR) with RTL handling.
- Money/date/digit formatters and Arabic search normalisation, with Jest tests.
- Dev-only demo data so the starter screens have something to render.

Milestone 1.5 (architecture guardrails) is done too: screens are composition-only, reads
and writes flow through feature hooks → services, and ESLint blocks layer violations.

Real screens start in milestone 2.

## Commands

```bash
npm install            # install dependencies
npx expo start         # start the dev server
npx expo start --android
npm run lint           # ESLint + Prettier
npm run typecheck      # tsc --noEmit
npm run test           # Jest (domain logic)
npx expo-doctor        # dependency/config health check
```

For native modules configured through config plugins (SQLCipher, notification icons, etc.),
use a development build instead of Expo Go:

```bash
npx expo prebuild
npx expo run:android
```

## Project layout

```
src/app                 Expo Router routes (screens and layouts only)
src/app/(app)           Tab screens — composition only
src/components/ui       Reusable primitives (card, button, segmented, screen…)
src/db                  Schema, migrations, seed data, SQL-only repositories
src/domain              Pure, tested logic: money, dates, periods, text
src/features            Feature UI + hooks: today, reports, transactions, settings
src/hooks               Shared UI hooks (formatters, restart prompt)
src/lib                 Query client/keys, i18n setup and RTL switching, theme tokens
src/services            Use cases: read services and zod-validated writes
src/stores              Zustand state (preferences, hydrated settings)
messages                en.json / ar.json string files
__tests__               Jest tests (domain logic, services, query keys)
```

Layering is one-way: `app → features → services → db/domain`. Screens and feature
components never import `@/db`, `@/services`, `expo-sqlite` or React Query — only feature
hooks do, and ESLint enforces it. UI never writes SQL; writes go through zod-validated
services. Derived totals are computed in SQL, user-facing strings always go through i18n,
and layout uses logical `start`/`end` edges (never `left`/`right`) so Arabic mirrors
correctly.

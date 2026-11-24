# Spendly

A personal, fully local expense tracker for Android, built with Expo and React Native.
English and Arabic (RTL) from the first screen. No accounts, no network, no analytics —
data lives in SQLite on the device.

The feature reference and roadmap are in `plans/spendly-plan.md`; implemented decisions are
recorded in `DECISIONS/DECISIONS.md`.

## Status

Milestone 2 (core entry loop) is in place:

- Today with the month summary, today's entries, and links to the day view and reports.
- Entry create, edit, delete, and "add another", with amount, description, category, kind, and a backfill date.
- Day view at `/day/[date]`: day total, previous/next navigation, jump-to-date, and add-for-that-day.
- Grouped category picker with inline category create (name, parent, kind, colour).
- SQLite database with a forward-only migration system, seed categories (EN/AR), and settings.
- Theme (light/dark/system), language (system/EN/AR), and RTL handling.
- Money/date/digit formatters and Arabic search normalisation, with Jest tests.

The Budget tab is a read-only scaffold; budgets arrive in milestone 5.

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
src/features            Feature UI + hooks: today, day, categories, transactions, reports, settings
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

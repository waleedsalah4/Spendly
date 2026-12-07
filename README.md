# Spendly

A personal, local-first expense tracker for Android, built with Expo and React Native.
English and Arabic (RTL) from the first screen. There is no account, no cloud sync, no ads,
and no analytics — the app's data lives in SQLite on the device.

## Why another expense tracker?

The app stores are full of expense trackers, and many of them are good. Spendly is not an
attempt to compete with them. It exists because I wanted a tracker that fits how I actually
record spending, and because I wanted to own the data.

- **Personal and customizable.** The app is shaped around my workflow: custom month and week
  start days, English/Arabic with full RTL, Western or Arabic-Indic digits, editable
  categories and subcategories, and reports that match the way I review a month.
- **Local-first and private.** There is no account, no sync service, no ad SDK, no analytics,
  and no third-party SDK receiving the data. The app does not send the database anywhere; it
  lives in SQLite on the phone. Any device-level backup remains under the OS settings.
- **A way into mobile development.** I spent years building for the web. Mobile is a
  different world — native APIs, app lifecycle, SQLite on device, RTL behavior, builds and
  releases. Spendly is my excuse to learn that world properly instead of only reading about it.
- **A tool for me first.** If it turns out useful to someone else later, great. But it is not
  trying to be the next big finance app.

## What it does today

- **Fast entry:** amount, description, category, expense/income, and a backfill date; edit,
  delete, and "add another" without leaving the form.
- **Categories:** grouped parent/child categories, colors, inline creation from the picker, and a
  Settings page to create, edit, archive, and restore categories.
- **Today and day view:** month summary, today's entries, day totals, previous/next day,
  jump-to-date, and adding an entry for a specific day.
- **Calendar:** Gregorian month grid with per-day totals, month navigation, and empty days that
  are easy to backfill.
- **Reports:** Week, Month, Year, and a custom range. Week and month navigate period by period;
  the month shows a ranked category breakdown with exact amounts and shares; the year lists the
  current year's twelve months with a year total; the range has two date pickers, totals,
  breakdown, and dated entries.
- **Bilingual and RTL:** English and Arabic, logical layout that mirrors correctly, localized
  dates and month names, and a choice of Western or Arabic-Indic digits.
- **Themes:** light, dark, or follow the system.
- **Local storage:** SQLite with forward-only migrations, seed categories in the active
  language, and settings stored on the device.

## Status

Spendly is still under development. Screens, data model, and features are evolving, and there
is no stable release yet.

## Commands

```bash
npm install            # install dependencies
npx expo start         # start the dev server (targets the development build)
npx expo start --go    # start with Expo Go instead
npx expo start --android
npm run lint           # ESLint + Prettier
npm run typecheck      # tsc --noEmit
npm run test           # Jest (domain logic)
npx expo-doctor        # dependency/config health check
```

The project uses `expo-dev-client`, so `npx expo start` targets a development build. For native
modules configured through config plugins (SQLCipher, notification icons, etc.), rebuild after
native changes:

```bash
npx expo prebuild
npx expo run:android
```

## Release

The permanent identity is `io.github.waleedsalah4.spendly` on both platforms. Build profiles live
in `eas.json`: `development` and `preview` produce installable APKs, `production` produces the Play
Store AAB.

```bash
npx eas-cli@latest build --profile development --platform android
npx eas-cli@latest build --profile preview --platform android
npx eas-cli@latest build --profile production --platform android
```

- `docs/release/install-and-verify.md` — device checklist for the release candidate, including the
  deferred dark-mode and brand/welcome checks.
- `docs/release/distribution.md` — sharing builds with testers, Play/TestFlight paths, signing, and
  why EAS is optional.
- `docs/store/` — English and Arabic store listing copy.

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

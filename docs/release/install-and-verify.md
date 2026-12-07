# Install and verify (release candidate)

Use this checklist for the final 9.6 pass. It covers the fresh install of the permanent app
identity plus the device checks deferred from 9.3a (dark-mode text inputs) and 9.4 (brand assets
and the one-time welcome). Work through it on a real Android device; note anything that fails and
fix it before the production build.

## 1. Before installing

The permanent application ID is `io.github.waleedsalah4.spendly`, which is a **different app** from
the old `com.wello00.spendly` development client.

- [ ] If the old development install has data worth keeping, export a backup from
      Settings → Data → Backup first. The new ID has a separate database.
- [ ] Uninstall the old `com.wello00.spendly` app so two Spendly icons do not coexist.
- [ ] Confirm the new build reports version `1.0.0` in Settings → About.
- [ ] Keep the Android keystore safe. Run `npx eas-cli@latest credentials` and record/export the
      keystore used for the development and preview builds; the production build must use the same
      signing identity if it is meant to replace a sideloaded install.

## 2. Build the development client

Build **after** the release config is final, so one native rebuild is enough.

```bash
# local debug client (device attached over USB)
npx expo run:android

# or a cloud development build
npx eas-cli@latest build --profile development --platform android
```

- [ ] Dev client installs and launches with the Spendly name and new icon.
- [ ] Metro connects and the app opens to Today (or the welcome screen on a truly fresh install).

## 3. Identity and first launch (9.6a / 9.4)

- [ ] Launcher label is **Spendly**; icon and adaptive icon match `app-logo.svg` on light and dark
      launchers. The adaptive mark should sit with a clear green margin (the foreground was reduced
      in 9.6b); it must not look clipped or oversized inside the circle/squircle.
- [ ] Cold start shows the green splash with the centred mark, no white flash, no stretched image.
- [ ] First launch only: the welcome screen appears with the brand colours and EN/AR copy, the
      **Get started** button works, and the screen auto-dismisses after about 2.5 seconds.
- [ ] Relaunch: the welcome screen does **not** appear again.
- [ ] Settings → About → **Show welcome again** exists in this development build
      (`__DEV__` only) and replays it. It must not appear in the production build.
- [ ] Settings → About shows version `1.0.0`, the app name, and the tagline.

## 4. Dark-mode text inputs (9.3a)

Switch the theme to dark, then open and focus every text field. The keyboard, cursor, and selection
colours should be readable and never white-on-white or black-on-black.

- [ ] Entry form: amount, description, note.
- [ ] Search field.
- [ ] Tag create/edit: name.
- [ ] Category create/edit: name.
- [ ] Recurring create/edit: name and any text field.
- [ ] No field shows an unthemed white keyboard or an invisible cursor.

## 5. Core flows (smoke)

- [ ] Add an expense and an income; edit; delete; **Add another** keeps the form open.
- [ ] Backfill a past date and confirm it appears in the day view and calendar.
- [ ] Today, day, calendar, Reports (week/month/year/range), and charts render correct totals.
- [ ] Category and tag pickers, inline category creation, and archived categories behave.
- [ ] Budgets: overall and per-category, under/near/over states.
- [ ] Recurring rules generate due entries once and respect the saved rule.
- [ ] Search and filters (text, category, tag, type, date, amount) with a seeded large dataset.
- [ ] Backup, merge/replace restore, and CSV export produce valid files.
- [ ] Daily reminder: permission flow, chosen time, next-trigger line, and Android 12 settings path.

## 6. Language, RTL, and formatting

- [ ] English: all screens, dates, and amounts.
- [ ] Arabic: full RTL mirroring, no clipped text, correct back/forward arrow direction.
- [ ] Switching EN ↔ AR in this development build asks for confirmation, then reloads.
- [ ] Western and Arabic-Indic digit styles both render correctly.
- [ ] Theme: light, dark, and follow-system all apply without a restart glitch.

## 7. Performance pass (then clean up)

- [ ] Seed 10,000 entries from Settings → Data and run the read benchmarks; confirm the numbers
      are in the accepted range (period reads tens of ms, all-history search roughly 300–400 ms).
- [ ] Search 953 results and fling the list; confirm blank cells only appear during a violent fling.
- [ ] **Clear the seeded entries** before the production build. No `perf-seed-v1` rows may ship.
- [ ] Confirm the original data (or an empty database) is intact after clearing.

## 8. Release candidate install

- [ ] Build the production-format artifact (`app-bundle` for Play, or a preview APK for sideload
      testing) and install it on a clean device/emulator.
- [ ] Repeat sections 3–6 against the release build; it must not show the `__DEV__` welcome replay.
- [ ] In the release build, changing the language reloads the app immediately: no confirmation
      dialog, the new language/direction is applied, and the app returns to a usable screen.
- [ ] Launch, background/resume, rotate (portrait only), and cold start without a crash.
- [ ] Airplane mode: the app still works fully; nothing attempts a network call.

## 9. Sign-off

| Check | Result | Device / OS | Date |
|---|---|---|---|
| Fresh install + identity | | | |
| Welcome screen | | | |
| Dark inputs | | | |
| Core flows | | | |
| EN/AR + RTL | | | |
| Performance + seed cleared | | | |
| Release candidate | | | |

Only after every row is green: build the production AAB and continue with the store submission.

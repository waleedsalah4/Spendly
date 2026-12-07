# Builds and distribution

How Spendly is built, and how to get it onto a phone for testing or release. EAS is the default
build service in this repo, but it is **not** a store and the app is not locked to it.

## Identity

| Thing | Value |
|---|---|
| Android application ID | `io.github.waleedsalah4.spendly` |
| iOS bundle identifier | `io.github.waleedsalah4.spendly` |
| Expo slug / deep-link scheme | `spendly` |
| EAS project ID | `bdd8e2ab-d6dd-481b-a658-c1d9e4cff4f0` |
| User-facing version | `1.0.0` (`app.json` → `expo.version`) |

The application ID cannot change after the first store upload. Anything that changes it needs a new
app, new signing identity, and a fresh install.

## Build profiles (`eas.json`)

| Profile | Command | Android output | Use |
|---|---|---|---|
| `development` | `npx eas-cli@latest build --profile development --platform android` | APK with dev client | Day-to-day development; needs Metro |
| `preview` | `npx eas-cli@latest build --profile preview --platform android` | Standalone release APK | Share with Android testers; release-candidate checks |
| `production` | `npx eas-cli@latest build --profile production --platform android` | AAB (Play Store) | Upload to Play Console |

### Development vs preview vs production

- **Development** is a debug app plus the dev-client machinery, with an unbundled debug JS bundle.
  It talks to Metro and carries debug symbols and all CPU architectures, which is why it is by far
  the largest (300 MB+ here). Do not judge size or speed from it.
- **Preview** is the same optimized release code as production, packaged as a universal APK so it
  can be installed directly. It embeds the JS bundle, runs without Metro, and is much smaller than
  the development build — but it still contains every ABI, so it is larger than what Play installs.
- **Production** is the same release code packaged as an AAB. An AAB is a publishing format, not an
  installable app: Play assembles per-device downloads (only the needed ABI, screen density, and
  language), so the user's actual download is smaller than the preview APK. Verify it through a
  Play testing track, not by sideloading.

- Version source is `remote`; the production profile auto-increments `versionCode`/`buildNumber`.
  The first production build starts at `1` unless you seed a value with
  `npx eas-cli@latest build:version:set`.
- `development` and `preview` builds are installable directly. `production` AABs are not: they must
  go through Play.
- Local alternative to a cloud dev build: `npx expo run:android`. For a local release build, run
  `npx expo prebuild`, then build with Gradle (Android) or Xcode (iOS). iOS release builds need
  macOS; this machine is Windows.

### Versioning for future updates

There are two different version numbers, and only one of them is manual:

| Value | Where | Who changes it | Purpose |
|---|---|---|---|
| `expo.version` (`1.0.0`) | `app.json` | **You, manually** | The human version shown in Settings → About and in the stores |
| `versionCode` (Android) / `buildNumber` (iOS) | EAS remote | **EAS, automatically** on production builds | The machine integer stores use to order uploads |

- Bump `expo.version` yourself before each release you care about: `1.0.1` for fixes, `1.1.0` for
  features, `2.0.0` for a big redesign. Commit the change with the release.
- Do **not** edit `versionCode`/`buildNumber`. The production profile auto-increments them through
  the remote version source. Preview and development builds reuse the current value, which is fine
  for sideloading: the signing key matches, so a new APK installs over the old one.
- This project has **no EAS Update** (`expo-updates` is not installed), so there is no way to push
  code without a build. Every preview update is a new APK and a new install link.
- If you want every preview build to get a fresh `versionCode` too, add `"autoIncrement": true` to
  the `preview` profile. It shares the same remote counter as production and does not hurt later
  store uploads.
- If you ever build release binaries locally, sync the numbers first with
  `npx eas-cli@latest build:version:sync` (or set them by hand) so you do not upload a duplicate.

## Signing

- EAS generates and stores an Android keystore on the first build. Run
  `npx eas-cli@latest credentials` to inspect it, and keep an exported backup: without the same
  keystore you cannot update a sideloaded install in place.
- When you publish to Play, use **Play App Signing**. Google holds the app signing key; your
  keystore becomes the upload key. A Play-installed build and a sideloaded APK signed by different
  keys cannot replace each other, so testers may need to uninstall one first.
- Never commit `*.jks`, `*.keystore`, or credential JSON to git.

## Sharing a build with Android friends

Any installable APK works; there is no review. In order of effort:

1. **EAS internal build link.** `preview` produces an APK and EAS shows a download URL and QR code.
   Anyone with the link can install it (public by default; can be restricted in the Expo project
   settings). Fastest option, but the link lives on Expo infrastructure.
2. **GitHub Releases.** Download the APK and attach it to a release. GitHub is just file hosting:
   the link is durable and independent of Expo, the history is visible, and nothing needs a store
   account. It is not a store — no auto-updates and testers still allow "install unknown apps".
   Public repo = public download; private repo = testers need repository access.
3. **Google Play internal testing.** Upload the AAB, add up to 100 testers by email, and they
   install through the Play Store with automatic updates. Requires a Play Console account
   (one-time registration fee) and an app setup.
4. **Google Play closed testing.** The proper beta track. For **personal accounts created after
   13 November 2023**, Play requires a closed test with at least **12 testers opted in
   continuously for 14 days** before you can apply for production access. Internal testing does
   not count toward that requirement. Budget about three weeks including review.

Firebase App Distribution is another option, but it adds a Firebase project for no benefit over an
APK link or Play tracks at this scale.

## Sharing a build with iPhone users

There is no equivalent of "send an APK link". All routes need a paid Apple Developer account:

- **TestFlight** (recommended): upload a build to App Store Connect; testers install the TestFlight
  app and accept an email or public-link invite. External testing needs a light review; builds
  expire after about 90 days.
- **Ad hoc**: each tester's device UDID must be registered (100 devices per year); adding a device
  means rebuilding or re-signing.

Expo Go cannot run Spendly: it uses native modules (SQLCipher, notifications, date picker) and a
custom app ID, so a real build is required on both platforms.

## Is EAS required?

No. EAS builds and submits the app, but the result is a standard APK/AAB/IPA. The durable pieces
are:

- the application ID,
- the signing keys,
- the store listings in Play Console / App Store Connect,
- your own copies of release artifacts.

You can leave EAS at any time by generating the native projects with `npx expo prebuild` and
building with Gradle/Xcode or CI. EAS Update is **not** enabled in this project, so there is no
runtime dependency on Expo servers.

## Release sequence

1. `docs/release/install-and-verify.md` on a real device, ending with the seeded data cleared.
2. `npx eas-cli@latest build --profile production --platform android`.
3. Upload the AAB to a Play testing track (internal first, then closed if the 12-tester rule
   applies) and verify the Play-signed install.
4. Only then promote to production or share the `preview` APK more widely.

<div align="center">

<img src="icons/icon-192.png" width="96" alt="Astawash icon">

# አስታዋሽ · Astawash

**A private, offline-first tracker for everything that expires.**
Passports, IDs, medicine, food, subscriptions, warranties and vehicle papers, with Ethiopian calendar dates and device-local reminders in the optional Android app.

**ፓስፖርት፣ መታወቂያ፣ መድኃኒት፣ ምግብ፣ ዋስትና እና የመኪና ሰነዶች ከማለቃቸው በፊት ይወቁ። መረጃዎ ከስልክዎ አይወጣም።**

[CI workflow](.github/workflows/ci.yml) · [Android APK workflow](.github/workflows/android-apk.yml)
![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)
![PWA](https://img.shields.io/badge/PWA-installable-0E3566)
![No tracking](https://img.shields.io/badge/tracking-none-1B6E38)

**Live app:** `https://<your-github-username>.github.io/astawash/` (available after enabling GitHub Pages) · [Report a bug](../../issues/new/choose) · [Contribute](CONTRIBUTING.md)

</div>

<p align="center">
  <img src="docs/screenshots/05-home.png" width="200" alt="Home dashboard in Amharic">
  <img src="docs/screenshots/07-reminders.png" width="200" alt="Reminders screen">
  <img src="docs/screenshots/10-calendar-export.png" width="200" alt="Calendar export wizard">
  <img src="docs/screenshots/11-home-dark.png" width="200" alt="Dark mode">
</p>

## 📥 Download for Android

[**Download the latest Astawash APK**](https://github.com/dromgorl-sys/astawash/releases/download/android-latest/Astawash-Android.apk) — open this link on your Android phone, download the file, and allow installation when Android asks.

- Browse all builds on [GitHub Releases](https://github.com/dromgorl-sys/astawash/releases).
- The APK is a release-signed build for **Android 7.0 and newer**. Future builds are signed with the same permanent key and update the app in place without losing your data.
- Release signing is set up; see [docs/ANDROID_RELEASE.md](docs/ANDROID_RELEASE.md) for how the key is managed.

## Why this exists

Documents and medicines expire quietly, and renewing a passport or residence permit often takes weeks. Astawash keeps everything in one place, warns you early, and does it **without an account, a server or tracking**. It is built Amharic-first, with the Ethiopian calendar (including Pagume and leap years) next to the Gregorian date.

## Features

- 🇪🇹 **Amharic and English** interface, switchable any time
- 📅 **Ethiopian and Gregorian dates**, with automatic conversion
- 🗂️ Categories: documents, food and medicine, subscriptions and warranties, vehicle, other
- ⏰ **Reminders per item** (for example a passport at 30/14/7/1 days, milk at 7 days only)
- 🔔 **Native local notifications** in the Capacitor Android app: reminders are scheduled on the phone without a calendar account, server, or push-notification service
- 📲 **Calendar export (`.ics`)** in the browser PWA: optional calendar integration with per-item alarm intervals
- 🔔 In-app attention banner and icon badge for expired and soon-to-expire items
- 🔁 Yearly repeat for renewals
- 📷 Optional photos of documents, resized and stored only on your device
- 💾 Backup and restore as a JSON file
- 🌙 Light and dark mode
- 📴 Works offline and installs to the home screen (PWA)
- 🔒 **Private by design**: no account, no analytics, no remote fonts or scripts, nothing uploaded

## Try it

**On your phone:** open the live app link above, then
- **Android (Chrome):** ⋮ menu → *Install app* / *Add to Home screen*
- **iPhone (Safari):** Share → *Add to Home Screen*

**On your computer:**

```bash
git clone https://github.com/<your-github-username>/astawash.git
cd astawash
python3 -m http.server 8080      # Windows: py -m http.server 8080
```

Then open <http://localhost:8080>. (Do not open `index.html` by double-clicking. Offline mode and installing need `http://localhost` or `https://`.)

The browser PWA is plain HTML, CSS and JavaScript. The optional Capacitor Android app adds an open-source native notification bridge and a small build step. For full Android notifications, users install the APK from **GitHub → Releases** (or use the direct download link above); installing the PWA from Chrome provides the browser version but not native local notifications.

## How reminders work

Astawash has two delivery modes that share the same item-level reminder settings:

- **Browser PWA:** the browser cannot reliably schedule notifications while the site is closed. Use the local `.ics` export to add expiry events and alarms to a calendar app.
- **Capacitor Android app:** the app schedules local notifications directly on the device with `@capacitor/local-notifications`. No calendar app, account, internet connection, server, or paid push-notification service is required for reminders after they have been scheduled.

When the user enables device reminders, Astawash requests notification permission once. Android notifications use the original Astawash chime, subject to the device’s notification-channel and sound settings. It then schedules the selected 30/14/7/1-day intervals at 09:00 local time for each item and up to three future yearly occurrences. Saving, editing, deleting, restoring a backup, changing the app language, and reopening the app refresh the pending schedule. Tapping a notification opens the matching item in Astawash.

Android reminders are deliberately scheduled as **inexact** alarms so the app does not request the special Alarms & reminders permission. Battery optimisation or system power management can delay delivery. Notification delivery also depends on the user's OS notification settings and Focus/Do Not Disturb settings.

The Android app never asks for calendar permission for its own reminders. Calendar export remains an optional separate feature. See [docs/TECHNICAL_NOTES.md](docs/TECHNICAL_NOTES.md) for implementation details.

## Privacy

Everything lives in local storage on your device. The browser PWA and Android app use separate local-storage containers, so export a JSON backup from the PWA and restore it in the Android app when moving records. The native notification plugin stores scheduled notifications on-device. Calendar and backup files are generated locally. If you import the `.ics` into an account calendar (Google, iCloud…), that provider syncs it under its own rules. Back up regularly, because clearing browser data removes your records.

## Project structure

```text
index.html              app shell
app.js                  all application logic (no framework)
styles.css              all styles (light and dark themes)
sw.js                   service worker (offline cache)
manifest.webmanifest    install metadata
icons/                  app icons
native/                 Capacitor local-notification bridge
assets/                 original notification chime
www/                    generated mobile web build (ignored by Git)
android/                generated Android project (create locally)
tests/                  date, calendar and notification-plan tests
scripts/                build, resource-sync and shell checks
docs/                   architecture, technical notes, screenshots, original designs
```

## Development

Requires Node.js 22+ for the Capacitor 8 mobile toolchain. The core PWA tests use only Node's built-in modules.

```bash
npm test            # Ethiopian/Gregorian conversion and .ics generation
npm run check       # every file the offline cache and manifest need exists
npm run verify      # tests + PWA shell check

# Install dependencies and build the Capacitor web assets
npm install
npm run build:mobile

# Prepare or update the Android project, then build a local debug APK
npm run cap:add:android
npm run android:debug

# Or open the native project in Android Studio
npm run cap:open:android
```

Architecture overview: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Roadmap and ideas

Good places to help (see [CONTRIBUTING.md](CONTRIBUTING.md)):

- [ ] Self-host Noto Sans Ethiopic so Amharic looks identical on every device
- [ ] "Add this one to Google Calendar" quick link per item
- [ ] Optional Google Calendar sync (opt-in, clearly labelled as leaving the device)
- [ ] More languages: Tigrinya, Afaan Oromo
- [ ] Encrypted backup file
- [x] Capacitor Android foundation and device-local notification scheduling (the Android project is generated locally or by GitHub Actions)
- [ ] Automated browser tests (Playwright)

## Contributing

Contributions are welcome, from fixing an Amharic phrase to building a feature. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md).

## Credits

UI designed with Google Stitch (original screens in [docs/design-reference](docs/design-reference/)). Icons and code by the project contributors. Licensed under the [MIT License](LICENSE).


## Android APK distribution through GitHub

Astawash is intended to be distributed from GitHub, not through Google Play. The `Build Android APK` GitHub Actions workflow creates a debug APK artifact on pushes to `main`/`master` for testing. The `Deploy Astawash PWA` workflow publishes the browser app to GitHub Pages; create a public repository and enable **Settings → Pages → Build and deployment → Source → GitHub Actions** once. For a public, updateable APK, create a permanent Android signing key once, add it as four GitHub Actions secrets, then push a version tag. Follow [docs/ANDROID_RELEASE.md](docs/ANDROID_RELEASE.md) for the full process.

Users download the signed APK from GitHub Releases and install it on Android. Android may ask them to allow installation from the browser or file manager used to open the file. No Play Store developer account is required. Keep the signing key backed up and never commit it to the public repository.

The iPhone experience remains the PWA installed from Safari's Add to Home Screen. The native local-notification APK in this repository is for Android distribution.


## Android local reminders and direct APK download

The Android application uses its own on-device local notifications. A calendar app is not required for expiry reminders; the `.ics` export is an optional calendar-copy feature. When a user saves an item with future reminder intervals, Astawash requests notification permission and schedules the selected reminders on that phone.

The Android APK is published as a direct download on the public GitHub Releases page: https://github.com/dromgorl-sys/astawash/releases/tag/android-latest. Android users can open that page on their phone and tap the `.apk` asset directly without signing in, opening Actions, or extracting a ZIP.

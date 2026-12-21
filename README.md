<div align="center">

<img src="icons/icon-192.png" width="96" alt="Astawash icon">

# አስታዋሽ · Astawash

**A private, offline-first tracker for everything that expires.**

Passports, IDs, medicine, food, subscriptions, warranties and vehicle papers, with Ethiopian calendar dates and reminders on your phone.

**Live app:** [dromgorl-sys.github.io/astawash](https://dromgorl-sys.github.io/astawash/) · **Android APK:** [Download the latest release](https://github.com/dromgorl-sys/astawash/releases/latest/download/Astawash-Android.apk)

[Report a bug](https://github.com/dromgorl-sys/astawash/issues/new/choose) · [Contribute](CONTRIBUTING.md) · [Architecture](docs/ARCHITECTURE.md)

![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)
![PWA](https://img.shields.io/badge/PWA-installable-0E3566)
![No tracking](https://img.shields.io/badge/tracking-none-1B6E38)

</div>

<p align="center">
  <img src="docs/screenshots/05-home.png" width="200" alt="Home dashboard in Amharic">
  <img src="docs/screenshots/07-reminders.png" width="200" alt="Reminders screen">
  <img src="docs/screenshots/10-calendar-export.png" width="200" alt="Calendar export wizard">
  <img src="docs/screenshots/11-home-dark.png" width="200" alt="Dark mode">
</p>

## Install

### Android

1. Open the [APK download link](https://github.com/dromgorl-sys/astawash/releases/latest/download/Astawash-Android.apk) on your Android phone (Android 7.0 or newer).
2. Download and install it, allowing installation from your browser when Android asks.
3. On first launch, allow notifications. Astawash then schedules your saved reminders automatically.

Each version tag (for example `v1.0.0`) publishes a signed APK to the same link, and it updates the installed app in place without losing data. See all builds on [GitHub Releases](https://github.com/dromgorl-sys/astawash/releases). Signing details are in [docs/ANDROID_RELEASE.md](docs/ANDROID_RELEASE.md).

### iPhone

1. Open [dromgorl-sys.github.io/astawash](https://dromgorl-sys.github.io/astawash/) in Safari.
2. Tap **Share → Add to Home Screen**.
3. To get reminders, use the calendar export: **Reminders → calendar wizard → Send to Calendar**, then confirm the import in Calendar.

The iPhone version is the installable web app (PWA). It works offline after the first visit, but the native notification scheduler is Android-only.

### Web or desktop

Open the live app, or run it locally:

```bash
git clone https://github.com/dromgorl-sys/astawash.git
cd astawash
python3 -m http.server 8080      # Windows: py -m http.server 8080
```

Open <http://localhost:8080>. Do not open `index.html` by double-clicking; offline mode and installation need `http://localhost` or `https://`.

## Features

- **Amharic and English** interface, switchable at any time
- **Ethiopian and Gregorian dates**, with automatic conversion
- Categories: documents, food and medicine, subscriptions and warranties, vehicle, other
- **Reminders per item** (for example a passport at 30/14/7/1 days, milk at 7 days only)
- **Native local notifications** in the Android app — no calendar account, server or push service
- **Calendar export (`.ics`)** on the web and iPhone, with per-item alarm intervals
- **Direct calendar opening** on Android: Send to Calendar opens your calendar app with the events
- In-app attention banner and icon badge for expired and soon-to-expire items
- Yearly repeat for renewals
- Optional photos of documents, resized and stored only on your device
- Backup and restore as a JSON file
- Light and dark mode
- Works offline and installs to the home screen (PWA)
- **Private by design:** no account, no analytics, no remote fonts or scripts, nothing uploaded

## How reminders work

- **Android app:** reminders are scheduled directly on the phone with `@capacitor/local-notifications` at 09:00 local time for each selected interval (30/14/7/1 days) and up to three future yearly occurrences. Saving, editing, deleting, restoring a backup, changing the language or reopening the app refreshes the schedule. Tapping a notification opens the matching item. Reminders use inexact alarms so the app does not need the special Alarms & reminders permission; battery optimisation and Do Not Disturb can delay or silence them.
- **Browser and iPhone (PWA):** browsers cannot reliably schedule notifications while the site is closed, so reminders use the `.ics` export. The events contain the selected alarm intervals and can be imported into any calendar app.

See [docs/TECHNICAL_NOTES.md](docs/TECHNICAL_NOTES.md) for implementation details.

## Privacy

Everything is stored locally on your device. The browser PWA and Android app use separate storage, so use **Export backup** in one and **Import backup** in the other to move records. Calendar and backup files are generated locally. Back up regularly, because clearing browser or app data removes your records.

## Development

Requires Node.js 22+ for the Capacitor 8 mobile toolchain. The core PWA tests use only Node's built-in modules.

```bash
npm test            # date conversion, calendar export and reminder-plan tests
npm run check       # every file the offline cache and manifest need exists
npm run verify      # tests + shell check

npm install
npm run build:mobile

# Prepare or update the Android project, then build a local debug APK
npm run cap:add:android
npm run android:debug

# Or open the native project in Android Studio
npm run cap:open:android
```

## Project structure

```text
index.html              app shell
app.js                  all application logic (no framework)
styles.css              styles (light and dark themes)
sw.js                   service worker (offline cache)
manifest.webmanifest    install metadata
icons/                  app icons
native/                 Capacitor notification and file-sharing bridge
assets/                 notification chime
www/                    generated mobile web build (ignored by Git)
android/                generated Android project (ignored by Git)
tests/                  date, calendar and notification-plan tests
scripts/                build, resource-sync and shell checks
docs/                   architecture, technical notes, release guide, screenshots
```

## Contributing

Contributions are welcome — from fixing an Amharic phrase to building a feature. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md). Pull requests to `main` need approval and a passing Android build check.

## Credits

Icons and code by the Astawash contributors. Licensed under the [MIT License](LICENSE).

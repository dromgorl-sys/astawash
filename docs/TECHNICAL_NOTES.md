# Technical notes: calendar export, browsers and privacy

> This is the long-form technical reference. For an overview see the [README](../README.md) and [ARCHITECTURE.md](ARCHITECTURE.md).

Astawash (አስታዋሽ) is a mobile-first, Amharic/English expiry tracker. The browser app is plain HTML, CSS and JavaScript with a local database, calendar export, offline support and install metadata. The optional Capacitor Android build adds native device notifications, direct calendar opening and native file sharing.

## Features

- Three-screen first-run introduction, with skip and language switching.
- Add, edit, view, search, filter, and delete tracked records.
- Categories for documents, food and medicine, subscriptions and warranties, vehicles, and other items.
- Ethiopian and Gregorian date entry/display, including conversion, Pagume, and leap-year handling.
- Optional notes, resized photos stored locally, and annual repeat dates.
- IndexedDB storage, with a localStorage fallback where IndexedDB is unavailable.
- Local JSON backup and restore.
- Cross-browser calendar export with progressive enhancement: Astawash checks whether the current browser can share the exact `.ics` file through the operating system. If it can, the native share panel opens and the user may choose Calendar. If it cannot, Astawash downloads the `.ics` file for manual import. Each selected expiry is a calendar event at 09:00 local device time; each event uses the reminder intervals saved on that specific item. For example, a passport can use 14 and 7 days while milk uses 7 days only. Yearly records export three future dated occurrences, each with the same item's own reminder intervals.
- In-app attention banner and navigation badge for expired records and records that have entered their own saved reminder window. The Alerts screen is a full reminder manager that lists every saved item, its expiry countdown, and its own reminder schedule, including dates more than 30 days away.
- Best-effort installed-app icon badge through the browser Badging API, where supported.
- Offline app-shell caching through a service worker.
- Amharic/English interface and light/dark appearance.

## Run on a computer

Use Python's built-in web server. From the project folder:

**Windows PowerShell**

```powershell
py -m http.server 8080
```

**Linux / macOS**

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080` in the browser on the same computer. Do not open `index.html` directly with `file://`. The first successful visit caches the app shell; after that, the app can open offline in that same browser and at that same origin. On a phone, `localhost` refers to the phone itself, not your computer; use the computer's LAN address for basic page/download testing, or an HTTPS development address to test the full PWA and native sharing features.

## Install on a phone

For PWA installation and service-worker offline caching on a phone, use an **HTTPS** address such as <https://dromgorl-sys.github.io/astawash/>. Visit that address on the phone once, then:

- **Android:** open the browser menu and choose **Install app** or **Add to Home screen**.
- **iPhone:** open the page in Safari, tap **Share**, choose **Add to Home Screen**, and confirm.

A plain HTTP address such as `http://192.168.x.x:8080` on a local Wi-Fi network is not treated as a secure origin by most browsers. `localhost` is a secure development exception only on the same device. The app itself does not block downloads on HTTP, but browser APIs used for native file sharing and service-worker installation/offline caching require a secure context in supporting browsers. For full phone testing before deployment, use an HTTPS preview or a locally trusted HTTPS development setup.

**Important:** local records are attached to the exact browser origin (scheme, hostname, and port). Changing from one hostname to another, changing the port, or moving the app to a new domain creates a separate browser storage area. Export a backup before moving or changing the app address.

**Updating from the previous Astawash build:** Astawash keeps the existing on-device database name, local-storage keys, backup format identifier, and calendar event UIDs for compatibility. Replace the app files at the same website origin and do not clear the browser site data; existing records and calendar event identities should remain available.

## Calendar alarms, banner, and badge

In the installed Android app, **Send to Calendar** uses the native Capacitor bridge (`window.AstawashNativeShare`): the `.ics` file is written to the app cache with `@capacitor/filesystem` and opened with `ACTION_VIEW` (`text/calendar`) through `@capawesome-team/capacitor-file-opener`. Android opens the default calendar app directly, or shows the calendar apps that can import the file. If no app can handle it, the bridge falls back to Android's share panel with `@capacitor/share`; backup export always uses the share panel because WebView downloads are not available.

The **Device notifications** card in Settings schedules reminders directly on the phone with `@capacitor/local-notifications`, so a calendar app is optional. On first launch the Android app asks for notification permission automatically; when the user allows it, Astawash schedules the saved reminders immediately. If the permission was denied, the Settings button and saving an item remain the ways to request it again.

For the pure browser PWA, the phone calendar is the scheduled alarm mechanism. The Capacitor Android build instead schedules device-local notifications directly. Astawash creates the `.ics` file locally; it does not send item data to a server. The primary **Send to Calendar** action uses progressive enhancement:

1. Astawash creates a `File` with the standard `text/calendar` MIME type.
2. It checks both `navigator.share()` and `navigator.canShare({ files: [file] })` for that exact file.
3. If the browser confirms that file sharing is supported, Astawash opens the operating system's share interface. The user chooses Calendar if the operating system offers it, then confirms the import. If Calendar is not listed as a share target, the user saves the `.ics` file to Files/Downloads and opens it from there.
4. If file sharing is missing or the browser rejects the `.ics` file type, Astawash downloads the `.ics` file. The user opens it from Downloads/Files and imports it into Calendar. A separate **Download the file** button is also available.

This means the app's core features can run in modern Chrome, Firefox, and Safari, while the calendar handoff adapts to each browser. The Web Share API is not supported consistently across all popular browsers, and file sharing has narrower support than sharing text or links. In particular, Firefox desktop does not currently provide the same native file-share path as Chrome/Safari; it uses the standard `.ics` download fallback. Safari on iOS and Chrome on Android can use the native share interface on supported versions, but the available share targets depend on the operating system. In browsers Astawash cannot force the default Calendar app to launch, cannot guarantee that Calendar appears in the share panel, and cannot verify that the user completed the import; the installed Android app opens the calendar app directly as described above.

The Web Share API requires a secure context (normally HTTPS). Astawash does not apply its own HTTPS gate to `.ics` downloads: on an insecure local test address, the download fallback remains available even when native sharing is unavailable. For phone testing over Wi-Fi, a plain HTTP LAN address may therefore test the app and download path but not the full PWA/native-share path. Use an HTTPS preview or trusted local HTTPS setup to test those features before deployment. `localhost` is a secure development exception only on the same device.

### Expected calendar behavior by browser

| Browser/device | Calendar-file behavior |
|---|---|
| Chrome on Android | Uses the system share panel only when the browser confirms it can share the `.ics` file; otherwise downloads it. |
| Safari on iPhone/iPad | Uses the system share panel when file sharing is available for the `.ics` file; otherwise downloads it. |
| Firefox on desktop | Uses the `.ics` download/import path. |
| Firefox on Android | Uses native file sharing only if the installed browser version reports support for this exact file; otherwise downloads it. |
| Other modern browsers | Astawash feature-detects the file operation rather than relying on browser-name checks; unsupported cases use `.ics` download. |

The application UI and local records are not dependent on calendar-sharing support. PWA installation prompts, share targets, and some offline capabilities vary by browser and operating system.

An item may still display its saved reminder choices but have no upcoming calendar alarms when all of its selected lead dates have already passed. Astawash now explains this per item. For events set at 09:00 local time, a reminder scheduled for today is included only before 09:00; after that time the trigger is already past. Confirm that imported events contain the alarms you selected, because calendar apps can interpret imported alarms differently.

Calendar export reads each selected item's saved `reminders` array. The intervals are not selected again in the export wizard and are never overwritten by a shared export setting. The app-wide default reminder choices in Settings are used only to preselect choices when creating a new item; existing records retain their own schedules. The Alerts screen displays all records and their individual schedules. If a selected item's name, expiry date, note, annual-repeat setting, or reminder intervals change, or a new future-dated item is added, Astawash flags the previous export as needing an update. The `.ics` events keep stable UIDs and include an increasing `SEQUENCE` value to help calendar apps recognize newer exports. The export status records whether the file was opened, shared or downloaded; none of these statuses proves that the user completed the calendar import. Calendar apps vary in how they handle re-imports; to avoid duplicates, remove the earlier Astawash events/calendar before importing a replacement if the calendar app does not update matching events.

The in-app banner and navigation badge use the same per-item settings: they include expired records, items expiring today, and future records at or inside their largest selected lead time (for example, 14 days for an item configured with 14 and 7 days). This is a reminder-window overview, not a clock-precise notification at each offset. It refreshes when Astawash is opened and when its views update. The app-icon badge is an optional enhancement: it depends on the browser, operating system, and installation state. The in-app count remains available when an OS badge is not supported. The browser PWA does not use a background JavaScript timer or web-push service; it relies on optional calendar export while closed. The Capacitor app instead uses the native local-notification scheduler.

## Privacy and local data

- No account or backend is used.
- Records, notes, photos, preferences, and the calendar-export state are stored in browser storage on this device.
- Calendar and JSON backup files are generated locally by the browser.
- No analytics, third-party scripts, remote fonts, or app-data upload endpoints are included.
- For strict device-only calendar storage, import the `.ics` into a local/on-device calendar. If you select a Google, iCloud, or another account calendar, that provider may sync imported events according to its own settings. This is separate from Astawash's local record store.
- Browser data can be cleared by the user or lost when browser storage is removed. Export a JSON backup before clearing data or changing devices.

## Tests

The date/calendar tests use Node.js built-in modules only:

```bash
npm test
```

The suite covers Ethiopian/Gregorian conversion, multi-year date round-trips, leap-year and Pagume rules, mixed per-item iCalendar alarm schedules, recurring exports, text escaping, 75-octet line folding, alarm counts, same-day 09:00 reminder cutoffs, item-specific explanations for reminders whose lead dates have passed, calendar refresh detection, and capability-based file-sharing detection with a browser download fallback.

## Project layout

See the [README](../README.md#project-structure) and [ARCHITECTURE.md](ARCHITECTURE.md).


## Native device-local notifications (Capacitor)

The Capacitor Android target uses `@capacitor/local-notifications` v8.3+; this plugin schedules local notifications on the device and does not need a server or push provider. The browser PWA loads `native-notifications.js`, a no-op fallback that keeps the browser build dependency-free. `npm run build:mobile` copies the static site to `www/` and replaces that fallback with a bundled Capacitor bridge for the mobile targets.

The application creates a notification plan from each item's own `reminders` array. Each lead time creates a separate notification at 09:00 in the device's current local time zone. Yearly recurring items schedule up to three future expiry occurrences. Notification IDs are deterministic 32-bit integers, with collision handling, so an update can cancel the old Astawash schedule and replace it without creating duplicates. Notification taps open the matching record in Astawash.

On first launch the Android app asks for notification permission automatically; when the user allows it, Astawash schedules the saved reminders immediately. Permission can also be requested from the Settings button or when saving an item. The app checks both the permission state and whether notifications are enabled in system settings. An original `assets/astawash_reminder.wav` chime is copied into the Android raw resources by `scripts/sync-native-resources.cjs`. Android creates an `astawash-reminders` channel using that sound. Astawash sets `isExactNotification: false`; expiry reminders do not need minute-perfect alarms, and this avoids asking for Android's special exact-alarm permission. Android battery policies may delay inexact notifications.

The PWA and native app have separate browser-storage containers. Move records between them with Astawash JSON backup/restore. The native app does not request calendar permission for its own reminders. `.ics` export remains optional for users who want expiry dates in a separate calendar.

### Capacitor development setup

Capacitor 8 requires Node.js 22 or newer. Android development requires Android Studio and an Android SDK. Run `npm install`, then `npm run cap:add:android` to create or sync the generated Android project. `npm run android:debug` prepares the project and builds a local debug APK. The GitHub Actions workflow builds APKs on hosted Android runners, so Android Studio is not required just to obtain the APK. The generated `www/` and `android/` folders are build artifacts and are not committed.

# Architecture

Astawash is a small, dependency-free progressive web app: HTML, CSS and one JavaScript file.

## Files

| File | Role |
|---|---|
| `index.html` | Static shell: top bar, `<main id="main-view">`, bottom navigation, toast |
| `app.js` | State, rendering, routing, storage, date conversion, calendar export, event handling |
| `styles.css` | Design tokens as CSS variables (`:root` and `:root[data-theme="dark"]`) and all component styles |
| `sw.js` | Offline cache of the app shell (`CACHE_NAME`, `APP_SHELL`) |
| `manifest.webmanifest` | Install name, icons, colours |

## How the UI works

`app.js` keeps a single `state` object and re-renders the `main-view` element with template strings when the route changes (`home`, `items`, `alerts`, `settings`, plus the add/edit, detail, onboarding and calendar flows). Clicks are handled with delegated listeners on `data-action` and `data-nav` attributes. All user text is passed through `escapeHtml` before it is inserted.

## Text and languages

Visible text lives in the `STRINGS` object, with one entry per language (`am`, `en`). Read it with `t('key')`. Add every new key to both languages.

## Data model

An item is saved like this:

```js
{
  id, name,
  category,        // documents | medication | subscriptions | vehicle | other
  expiryISO,       // Gregorian "YYYY-MM-DD" (the source of truth)
  calendarType,    // which calendar the user entered the date in
  ethiopianDate,   // { year, month, day } when entered in the Ethiopian calendar
  reminders,       // e.g. [30, 14, 7, 1] (days before expiry)
  recurring,       // repeats yearly
  note, photo,     // photo is a resized JPEG data URL
  createdAt, updatedAt
}
```

Settings: `language`, `theme`, `calendar`, default `reminders`, calendar-export status, banner and onboarding flags.

## Storage

Records are stored in **IndexedDB** (database `astawash-local-data`) with a **localStorage** fallback (`astawash-items`, `astawash-settings`). Backups use the format `astawash-backup`; calendar event IDs end in `@astawash.local`. The app was called *Tebaki* before release: on first start it imports any data saved under the old `tebaki-*` names, and restore still accepts old `tebaki-backup` files. Please do not rename these identifiers without a migration.

## Dates

Everything is converted through the Julian Day Number (`gregorianToJdn`, `jdnToEthiopian`, `ethiopianToGregorian`…). The Ethiopian year has 12 months of 30 days plus Pagume (5 days, 6 in leap years, when `year % 4 === 3`). `tests/date-ics.test.cjs` covers round-trips and leap years.

## Calendar export (`generateICS`)

- One event per item occurrence at 09:00 local time
- One `VALARM` per saved reminder interval, per item
- Stable `UID`s and an increasing `SEQUENCE`, so calendar apps can recognise updated events
- Yearly items export three future occurrences
- Text is escaped and lines are folded to 75 octets (RFC 5545)
- Delivery: in the installed Android app the `.ics` opens the calendar app directly (falling back to the share panel); in browsers, Web Share with the `.ics` file when the browser confirms support, otherwise a normal download

## Offline

`sw.js` precaches the shell and serves from cache first. Only same-origin GET requests are handled. Bump `CACHE_NAME` whenever shell files change.

## Tests

`tests/date-ics.test.cjs` loads `app.js` in a Node `vm` context (stopping before `initialize()`) and tests the pure functions. `scripts/check-shell.cjs` checks that the files the cache and manifest refer to exist and that nothing external is loaded.


## Native notification layer

The core app remains framework-free HTML/CSS/JavaScript. In a browser, `native-notifications.js` provides an inert bridge so ordinary PWA installs retain calendar export without loading Capacitor packages. The `scripts/build-mobile.cjs` script copies the web assets to `www/` and bundles `native/native-notifications-entry.mjs`, which uses Capacitor's Local Notifications plugin in the Android build.

The same app function `createNativeReminderPlan()` converts each saved item's own reminder intervals into stable, dated notification requests. Native notifications are rescheduled after item CRUD, backup restore, app language changes, and app resume. The OS owns delivery after scheduling; no background JavaScript timer or network service is involved. The bridge uses the OS notification sound with an original Astawash chime asset, and the native resource sync script installs that asset into Android build resources.

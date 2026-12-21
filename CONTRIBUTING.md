# Contributing to Astawash

Thank you for helping! You do not need to be an expert. Fixing one Amharic word is a real contribution.

## Ground rules

1. **Privacy first.** No analytics, trackers, remote fonts, CDN scripts, or network calls with user data. `npm run check` fails if `index.html` loads anything external.
2. **Offline-first.** Everything the app needs must be in the repo and listed in `sw.js`.
3. **Amharic and English together.** Every new visible string goes in both languages.
4. **Keep it simple.** Plain HTML, CSS and JavaScript. Please do not add a framework or build step without opening an issue first.

## Easy ways to start

- Look for issues labelled **good first issue** or **translation**
- Improve Amharic wording (a native speaker's review is very valuable)
- Test on your phone and report what you see
- Add a test for a date edge case

## Run it locally

```bash
git clone https://github.com/YOUR-USERNAME/astawash.git
cd astawash
python3 -m http.server 8080       # Windows: py -m http.server 8080
npm run verify                    # tests + shell check
```

Open <http://localhost:8080>.

## Make a change (step by step)

1. Click **Fork** on GitHub to get your own copy.
2. Clone your fork, then create a branch: `git checkout -b fix-amharic-settings-text`
3. Make your change and run `npm run verify`.
4. Commit with a clear message: `git commit -am "Fix wording on Settings screen"`
5. Push and click **Compare & pull request** on GitHub. Fill in the template.

You can also edit a single file directly on GitHub (pencil icon), and GitHub will guide you to open a pull request.

## Where things are

| I want to... | Look in |
|---|---|
| Change text or add a translation | `STRINGS` in `app.js` (`am` and `en` objects) |
| Change colours or layout | `styles.css` (colour variables are at the top) |
| Fix a date or calendar bug | date helpers and `generateICS` in `app.js`, plus `tests/date-ics.test.cjs` |
| Change what works offline | `sw.js` |

## Important: updating the offline cache

When you change `index.html`, `styles.css`, `app.js` or the icons, bump `CACHE_NAME` in `sw.js` (for example `astawash-shell-v8` → `v9`). Otherwise phones that already installed the app keep showing the old version.

## Code style

- 2 spaces, UTF-8, LF line endings (`.editorconfig` handles this in most editors)
- Prefer small functions and clear names
- Add a test when you fix a date or calendar bug

## Reporting bugs and ideas

Use the [issue templates](../../issues/new/choose). Please do **not** attach photos of real documents.

## Security

See [SECURITY.md](SECURITY.md).

# Android APK builds and GitHub Releases

Astawash builds and publishes its Android APK with GitHub Actions. The workflow is defined in [`.github/workflows/android-apk.yml`](../.github/workflows/android-apk.yml).

## How builds are published

- **Push to `main`:** builds a signed release APK and publishes it to the rolling [`android-latest`](https://github.com/dromgorl-sys/astawash/releases/tag/android-latest) release as `Astawash-Android.apk`. The asset is replaced on every build, so this link always points to the newest version:

  ```
  https://github.com/dromgorl-sys/astawash/releases/download/android-latest/Astawash-Android.apk
  ```

- **Version tag (`v*`):** builds a signed release APK and publishes a versioned GitHub Release, for example `Astawash-Android-v1.0.0.apk`.
- **Pull request:** runs the tests and builds an APK for verification only; nothing is published from pull requests. Fork pull requests do not receive repository secrets, so they build a debug APK.

The signed APK uses the permanent Astawash release key with v1, v2 and v3 signatures, so new builds install as in-place updates without losing data. Each build gets an increasing Android `versionCode` based on the GitHub Actions run number.

## Release signing

Release signing is already configured for this repository through four GitHub Actions secrets:

- `ASTAWASH_KEYSTORE_BASE64`: the PKCS12 keystore encoded as one Base64 string
- `ASTAWASH_KEYSTORE_PASSWORD`: the keystore password
- `ASTAWASH_KEY_ALIAS`: `astawash`
- `ASTAWASH_KEY_PASSWORD`: the key password

The keystore file and passwords are never committed to this repository. Keep a secure offline backup of the keystore: if it is lost, future versions cannot update an installed APK in place.

### Creating a versioned release

```sh
git tag v1.0.1
git push origin v1.0.1
```

Use the same keystore for every release and increment the tag (`v1.0.1`, `v1.1.0`, and so on).

### Setting up signing on a fork or new repository

1. Generate a PKCS12 keystore on your computer (Android Studio includes `keytool`):

   ```sh
   keytool -genkeypair -v -keystore astawash-release.p12 -storetype PKCS12 -keyalg RSA -keysize 2048 -validity 10000 -alias astawash
   ```

   Or with OpenSSL:

   ```sh
   openssl req -x509 -newkey rsa:2048 -keyout key.pem -out cert.pem -days 10000 -nodes -subj "/CN=Astawash/O=Astawash/C=ET" -sha256
   openssl pkcs12 -export -out astawash-release.p12 -inkey key.pem -in cert.pem -name astawash
   rm key.pem cert.pem
   ```

2. Encode the keystore as Base64:

   **Windows PowerShell**

   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes('.\astawash-release.p12')) | Set-Clipboard
   ```

   **macOS / Linux**

   ```sh
   base64 -w 0 astawash-release.p12
   ```

   On macOS, if `-w` is not supported, use `base64 astawash-release.p12 | tr -d '\n'`.

3. In the repository, open **Settings → Secrets and variables → Actions → New repository secret** and add the four secrets listed above. Never paste the keystore or passwords into a commit, issue or chat.
4. Push to `main` (or push a `v*` tag) to publish a signed build.

Without the secrets, the workflow still builds a debug-signed test APK. Debug keys are temporary, so a later build cannot update an installed debug APK in place.

## Install on Android

1. Open the download link on the Android phone.
2. Open the downloaded APK and allow installation from the browser or file manager when Android asks (**Install unknown apps**).
3. On first launch, allow notifications when prompted. Astawash then schedules the reminders for your saved items on the phone.

Reminders are stored by Android and do not need Google Calendar, an account or an internet connection after they are scheduled.

## Build requirements

The hosted workflow uses Node.js 22, Java 21, Android SDK Platform 36 and Android Build Tools 36.0.0. No local Android Studio installation is needed to produce the APK on GitHub Actions.

The browser PWA is deployed separately to GitHub Pages by [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml) at <https://dromgorl-sys.github.io/astawash/>. Native local notifications and direct calendar opening are available in the Android APK; browser and iPhone users have in-app alerts and `.ics` calendar export.

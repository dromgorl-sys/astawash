# Android APK builds and GitHub Releases

Astawash can build an Android APK on GitHub Actions. The workflow creates a debug APK for testing whenever you push to `main`/`master`, open a pull request, or run it manually — unless the release signing secrets below are configured, in which case every push to `main` builds a **signed release APK** instead.

Every successful build on `main` is also published to the rolling `android-latest` GitHub Release as `Astawash-Android.apk`, giving a stable one-tap download link for Android phones:

```
https://github.com/dromgorl-sys/astawash/releases/download/android-latest/Astawash-Android.apk
```

With the four signing secrets configured, this APK is a release build signed with the permanent Astawash key (v1 + v2 + v3 signatures), so newer builds install as in-place updates. Pushing a version tag such as `v1.0.0` additionally publishes a versioned GitHub Release (`Astawash-Android-v1.0.0.apk`).

## 1. Push the project

Create a **public** GitHub repository named `astawash` (GitHub Free includes Pages for public repositories). Extract this ZIP, open a terminal in the extracted project folder, and run:

```sh
git init
git add .
git commit -m "Prepare Astawash PWA and Android APK build"
git branch -M main
git remote add origin https://github.com/YOUR-GITHUB-USERNAME/astawash.git
git push -u origin main
```

Replace `YOUR-GITHUB-USERNAME` with your GitHub username. If Git asks you to authenticate, complete GitHub's normal sign-in flow.

In the repository, enable **Settings → Pages → Build and deployment → Source → GitHub Actions**. The `Deploy Astawash PWA` workflow publishes the browser app. The Android workflow runs on the same push. Open **Actions → Build Android APK → latest successful run**, then download the `debug-test-build` artifact. It is suitable for initial device testing.

A debug APK is signed with a temporary key created on the GitHub runner. It is not suitable for publishing successive updates: a later run can use a different debug key, and Android will refuse an in-place update signed by a different key.

## 2. Create a permanent Android signing key (one time)

Do this on your own computer. Keep the generated `.jks` file and passwords private and backed up. **Never commit the keystore or passwords to GitHub.** The repository `.gitignore` excludes common keystore files.

You need a JDK with `keytool` (Android Studio includes a suitable JDK), or OpenSSL. Create a PKCS12 keystore. In PowerShell or a terminal, run:

```sh
keytool -genkeypair -v -keystore astawash-release.p12 -storetype PKCS12 -keyalg RSA -keysize 2048 -validity 10000 -alias astawash
```

Or with OpenSSL:

```sh
openssl req -x509 -newkey rsa:2048 -keyout key.pem -out cert.pem -days 10000 -nodes -subj "/CN=Astawash/O=Astawash/C=ET" -sha256
openssl pkcs12 -export -out astawash-release.p12 -inkey key.pem -in cert.pem -name astawash
rm key.pem cert.pem
```

Choose a strong keystore password. When keytool asks for the key password, press Enter to use the same password. Keep the keystore and password in a safe place. Losing this key means future versions cannot update the currently installed APK in place.

## 3. Add four GitHub Actions secrets

Open your repository on GitHub → **Settings → Secrets and variables → Actions → New repository secret**. Add:

- `ASTAWASH_KEYSTORE_BASE64`: the keystore file encoded as one Base64 string.
- `ASTAWASH_KEYSTORE_PASSWORD`: the keystore password.
- `ASTAWASH_KEY_ALIAS`: `astawash`.
- `ASTAWASH_KEY_PASSWORD`: the key password (the same value if you pressed Enter above).

To get the Base64 text:

**Windows PowerShell** (copies it to the clipboard):

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes('.\astawash-release.p12')) | Set-Clipboard
```

**macOS/Linux**:

```sh
base64 -w 0 astawash-release.p12
```

On macOS, if `-w` is not supported, use `base64 astawash-release.p12 | tr -d '\n'`.

Paste the output into the `ASTAWASH_KEYSTORE_BASE64` secret. Do not paste it into a commit, issue, or chat.

## 4. Create a signed GitHub Release

After the four secrets are saved, create and push a version tag:

```sh
git tag v1.0.0
git push origin v1.0.0
```

GitHub Actions builds a signed release APK and attaches it to the GitHub Release for that tag. For future versions, use the same keystore and increment the tag (`v1.0.1`, `v1.1.0`, and so on). The workflow assigns an increasing Android `versionCode` based on the GitHub Actions run number.

## 5. Install on Android

Download the `.apk` from the GitHub Release on the Android phone, open it, and follow Android's prompts to allow installation from the browser or file manager. Users may need to enable **Install unknown apps** for the app they used to open the APK. This is Android's normal sideloading flow; Astawash does not bypass it.

After installing, open Astawash, enable **Device notifications** in Settings, and allow notifications when Android asks. Create or restore items and enable reminder scheduling. The reminders are stored by Android and do not need Google Calendar or an internet connection after scheduling.

## Build requirements

The hosted workflow uses Node.js 22, Java 21, Android SDK Platform 36, and Android Build Tools 36.0.0. Capacitor 8 documents these as compatible requirements. No local Android Studio installation is needed just to produce the APK on GitHub Actions.

The PWA remains a separate web build. Native local notifications run only in the installed Android APK; browser-only PWA users continue to have in-app alerts and `.ics` calendar export.

# Build Android APK — Scheme Saathi

This project is an **Expo (React Native)** app. An `.apk` is a native Android binary, so it
must be built with the Android toolchain (JDK + Android SDK + Gradle). It cannot be produced
by a simple file conversion.

Two ways to get the APK:

## Option 1 — Download the APK built by GitHub Actions (no setup needed)

Every push to `main` or `arena/**` triggers **Build Android APK** (`.github/workflows/build-apk.yml`):

1. Open the repo on GitHub → **Actions** tab → **Build Android APK**.
2. Open the latest run → scroll to **Artifacts** → download **`scheme-saathi-apk`**.
3. Unzip → you get `app-debug.apk`.
4. On your phone: allow *Install unknown apps* for your browser/files app, then tap the APK to install.

> This is a **debug build** (signed with the debug key) for testing. For Play Store / production
> release signing, see Option 2.

## Option 2 — Build locally with EAS (recommended for release)

```bash
npm install -g eas-cli
eas login
eas build --platform android --profile preview   # produces an .apk
```

`eas.json` is already configured: `preview` and `production` both use `"buildType": "apk"`.
EAS builds in the cloud, so you don't need Android Studio locally.

## Option 3 — Build locally with Android Studio / Gradle

```bash
npm ci
npx expo prebuild --platform android --clean
cd android && ./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

Requires JDK 17 and the Android SDK.

## Note about the Google Drive link

The sandbox that built this repo cannot access `drive.google.com` (outbound network is
restricted to GitHub / npm / PyPI), so the Drive file could not be downloaded here.
If the Drive file is **different** from this repo, upload it directly in Arena
(drag & drop the file into the chat) instead of sharing a Drive link, and the build
can be repeated from that exact source.

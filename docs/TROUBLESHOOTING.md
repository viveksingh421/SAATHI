# Troubleshooting

## `View config getter callback for component 'circle' must be a function`

```
ERROR [Invariant Violation: View config getter callback for component `circle`
must be a function (received `undefined`). Make sure to start component names with a capital letter.]
```

**Cause (fixed in this repository).** `CircleProgress` rendered raw SVG host tags — lowercase
`<svg>` and `<circle>` — instead of `react-native-svg` components. React treats lowercase tags as
host components, React Native has no view config named `circle`, and rendering one throws. It broke
the profile-completion gauge, which is mounted on the Home and Profile screens.

**Fix.** `src/components/ui/ProgressIndicator.tsx` now uses `Svg` / `Circle` from
`react-native-svg`. Regression guard: `src/__tests__/noRawSvgHostComponents.test.ts` scans the
whole `src/` tree and fails if any file uses a lowercase SVG tag or renders SVG without importing
`react-native-svg`.

```bash
npm test -- noRawSvgHostComponents
```

**If you add SVG of your own:** import the primitives (`Svg, Circle, Path, Rect, Line, G, Defs,
LinearGradient, Stop, ClipPath, Mask`) from `react-native-svg` and always capitalise them.

## `Development build: Unable to determine the default URI scheme…`

```
Development build: Unable to determine the default URI scheme for deep linking into the app.
Ensure that the expo-dev-client package is installed.
```

**This is a CLI start-up warning, not an app crash** — and it is about the dev client, not the
scheme. The app's scheme *is* declared (`scheme: 'schemesaathi'` in `app.config.ts`; verify with
`npx expo config --type public --json`). The message is printed when Expo CLI is asked for a
development build while `expo-dev-client` is not installed.

This repository ships **no `android/` or `ios/` folder and no `expo-dev-client`**, so it is meant
to run in **Expo Go** (or the browser):

```bash
npm start          # Expo Go: scan the QR code
npm run start:go   # explicit Expo Go
npm run web        # browser
npm run android    # Expo Go on an attached Android device/emulator
```

If you actually need a custom development build (extra native modules, the dev menu, deep-link
handoff), install the dev client first and build natively — then the warning goes away:

```bash
npx expo install expo-dev-client
npx expo run:android       # or: npx expo run:ios
npx expo start --dev-client
```

Nothing in this app requires a dev build: reminders use **local** notifications (available in Expo
Go), and OCR, speech and document picking all work in Expo Go. Remote push is intentionally not
implemented.

## `[runtime not ready]: Error: Cannot find native module 'ExpoSpeechRecognition'`

**Cause (fixed in this repository).** `src/services/useSpeech.ts` used to import
`expo-speech-recognition` at the top of the file. That package is a **third-party native module
Expo Go does not bundle**, so the import ran `requireNativeModule('ExpoSpeechRecognition')` while the
app was still starting and killed it before the first screen — even though the hook's `try/catch`
guards looked correct (they never got to run).

**Fix.** The module is now loaded lazily through `src/services/speechRecognition.ts`:

```ts
export function getSpeechRecognition(): SpeechRecognitionModule | null {
  if (cached !== undefined) return cached;
  try { cached = require('expo-speech-recognition')?.ExpoSpeechRecognitionModule ?? null; }
  catch { cached = null; }
  return cached;
}
```

`useSpeech` subscribes to `result`/`error` events manually (the package's
`useSpeechRecognitionEvent` hook touches the native module during render and cannot be called
conditionally). When the module is absent, the assistant shows
*"Voice input needs a development build…"* and the microphone is disabled — text input, spoken
replies (`expo-speech` **is** in Expo Go) and every other feature keep working.

Guards: `src/services/__tests__/speechRecognition.test.ts` (loader returns `null` instead of
throwing) and `src/__tests__/noEagerNativeModuleImports.test.ts` (no file may statically import an
Expo-Go-incompatible native module).

**To actually use voice input**, run a development build — that bundles the module (and clears the
"Development build: Unable to determine the default URI scheme" warning too):

```bash
npx expo install expo-dev-client
npx expo run:android      # or: npx expo run:ios
npx expo start --dev-client
```

## `Cannot find module 'dotenv/config'` when reading the Expo config

`app.config.ts` no longer hard-imports `dotenv`. Expo CLI loads `.env` files by itself, so the
`dotenv` fallback is wrapped in `try/catch` — a missing optional package can no longer abort config
resolution (which used to strip `scheme`, permissions and plugins from the resolved config).
If you want the fallback, `npm install` restores it (`dotenv` is declared in `package.json`).

## `The Scheme Saathi server is not configured for this build`

This appeared on the very first screen when `EXPO_PUBLIC_API_BASE_URL` was unset — a missing `.env`
made the app unusable. The app now **derives** the backend address when the variable is absent
(`src/config/apiBaseUrl.ts`), so `npm start` works out of the box:

| Where it runs              | Derived backend                  |
|----------------------------|----------------------------------|
| Expo Go / dev client       | `http://<Metro LAN host>:8000`   |
| Web on Expo dev ports      | `http://localhost:8000`          |
| Web behind a proxy/host    | the page's own origin            |
| Android emulator           | `http://10.0.2.2:8000`           |
| iOS simulator              | `http://localhost:8000`          |
| Production native bundle   | none — must be configured        |

Settings shows the resolved URL and why it was chosen ("auto: Expo dev server", "configured", …).
Set `EXPO_PUBLIC_API_BASE_URL` to override, and restart with `npx expo start -c` — it is inlined at
bundle time. The address must be reachable **from the device**, not from your laptop:

- Physical device: `http://<your-LAN-IP>:8000` (same Wi-Fi; run uvicorn on `0.0.0.0`)
- Web: add the dev origin to the backend's `CORS_ORIGINS`
- Android emulator: `10.0.2.2` is the host machine's alias; `localhost` inside the emulator is the
  emulator itself.

If the backend is unreachable you now get "Unable to reach the server…" instead of the configuration
error, which means the address was resolved but the request failed — check the server, the port and
the Wi-Fi network.

## Installed APK shows “Backend not reachable”

The APK installed fine; the app simply has no backend to talk to. Release bundles deliberately do
**not** fall back to `10.0.2.2`/`localhost` (those only exist inside an emulator/simulator), so an
APK built with an empty `EXPO_PUBLIC_API_BASE_URL` reports “not configured”. Fix: deploy the
backend (free walkthrough in `docs/DEPLOYMENT.md` — Render + Neon), set
`EXPO_PUBLIC_API_BASE_URL=https://<your-backend>` via `eas env:set` for the `preview`/`production`
environments, rebuild with `eas build --profile preview`, and reinstall. A local `.env` alone does
nothing for cloud builds — EAS does not upload git-ignored files. On the free Render plan the very
first request after idle can take ~30–60 s while the service wakes; retry before debugging.

## Reminders do not appear as device notifications

Device alerts need the OS notification permission and a dated, unread reminder. Check the status
banner on **Notifications**:

- *"Device notifications are not available here"* — you are on web; use the in-app inbox.
- *"Notification permission was not granted"* — enable notifications for the app in system settings.
- *"…scheduled as device alerts"* — working. Alerts fire at **09:00 local** on the reminder's due
  date; reminders without a date, already-read ones, and past-dated ones are never scheduled.

## `alembic: command not found` / schema errors after pulling

Migrations are the source of truth for schema changes:

```bash
cd backend
pip install -r requirements.txt   # includes alembic and ruff
alembic upgrade head
```

Development SQLite also works with `DB_AUTO_CREATE=true` (the default), which creates missing
tables at startup. Production must use `alembic upgrade head` with `DB_AUTO_CREATE=false`.

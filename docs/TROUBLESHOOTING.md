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

## `Cannot find module 'dotenv/config'` when reading the Expo config

`app.config.ts` no longer hard-imports `dotenv`. Expo CLI loads `.env` files by itself, so the
`dotenv` fallback is wrapped in `try/catch` — a missing optional package can no longer abort config
resolution (which used to strip `scheme`, permissions and plugins from the resolved config).
If you want the fallback, `npm install` restores it (`dotenv` is declared in `package.json`).

## Android network error / cannot reach the API

`EXPO_PUBLIC_API_BASE_URL` is inlined at bundle time and must be reachable **from the device**, not
from your laptop:

- Android emulator: `http://10.0.2.2:8000`
- Physical device: `http://<your-LAN-IP>:8000` (same Wi-Fi; the API must bind `0.0.0.0`)
- Web: `http://localhost:8000` (add the dev origin to `CORS_ORIGINS` on the backend)

Restart with `npx expo start -c` after changing `.env`.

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

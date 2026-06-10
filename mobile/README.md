# Nutshell Mobile (Expo)

Customer-facing iOS + Android app for the Nutshell cashew commerce platform.
Built with Expo SDK 52, Expo Router, React Query, and Zustand. Shares the same
FastAPI backend and Postgres database as the web app.

## Architecture at a glance

```
mobile/
├── app/                    # Expo Router file-based routes
│   ├── _layout.tsx         # Root: providers + auth hydration + splash
│   ├── index.tsx           # Redirect → /(tabs)
│   ├── (auth)/             # login + register modal stack
│   ├── (tabs)/             # shop · cart · orders · chat · profile
│   ├── product/[sku].tsx
│   ├── checkout.tsx
│   └── orders/[id].tsx
└── src/
    ├── api/                # fetch wrappers per resource (auth, catalog, cart, orders, chat)
    ├── auth/               # SecureStore + Zustand store
    ├── components/         # Screen, Button, Price, ProductCard, States
    ├── config.ts           # API_URL resolution
    └── theme.ts            # cashew design tokens
```

### Why this stack (and the long-term plan)

This is **Phase 0**: a working app that runs on real devices today. The
architecture is intentionally built so we can carry it to ~1M MAU without a
rewrite.

| Concern         | Today (Phase 0)                                 | Future scale |
| --------------- | ----------------------------------------------- | ------------ |
| Auth tokens     | Bearer access + rotating refresh, SecureStore   | RS256 keys, App Attest / Play Integrity for client attestation |
| Networking      | `fetch` + React Query (cached, retry, persist)  | Same — battle-tested |
| Streaming chat  | Manual SSE over `fetch` (RN has no EventSource) | Same; back-end may move to WebSocket / managed LLM |
| State           | Zustand for auth, React Query for server state  | Same |
| Build           | Expo managed + EAS Build (3 channels)           | Same; OTA updates via EAS Update |
| Payments        | Mock PI (web parity) → simulate-paid            | Stripe PaymentSheet (RN SDK) |
| Observability   | x-request-id propagation                        | Sentry + analytics SDK (placeholder in config) |

## Prerequisites

1. **Node** 20+ and **npm** 10+ (verified on Node 24 / npm 11).
2. The **Expo Go** app on your phone (iOS App Store / Android Play Store).
3. The backend stack running locally (see [../README.md](../README.md)).

## Configure the API URL

The phone must reach your laptop's FastAPI. Two things to do:

### 1. Find your laptop's LAN IP

- macOS / Linux: `ifconfig | grep "inet "` (pick the `192.168.x.x` one)
- Windows: `ipconfig` → look for "IPv4 Address" on your active adapter

### 2. Set `EXPO_PUBLIC_API_URL`

Copy and edit:

```bash
cp .env.example .env
# then edit .env:
# EXPO_PUBLIC_API_URL=http://192.168.1.42:8000
```

### 3. Allow that origin in the API CORS list

In the **root** `.env` (the one next to `docker-compose.yml`), make sure your
LAN IP is in `CORS_ORIGINS`, then restart the api container:

```bash
# root .env
CORS_ORIGINS=http://localhost:3000,http://192.168.1.42:8081
```

Expo Go on Android proxies through `8081`. On iOS, the simulator can usually
talk straight to `localhost:8000`; physical iOS devices need the LAN IP.

## Install & run

```bash
cd mobile
npm install
npx expo start
```

Scan the QR code in **Expo Go** (Android) or the **Camera** app (iOS).

### Common commands

```bash
npm start            # Expo dev server (QR for Expo Go)
npm run android      # opens Android emulator (if installed)
npm run ios          # opens iOS simulator (macOS only)
npm run typecheck    # tsc --noEmit
```

## App assets

Branded icons and splash are generated from the cashew palette by a script
(no design tooling needed). Re-run it after tweaking `src/theme.ts`:

```bash
powershell -ExecutionPolicy Bypass -File scripts/gen-assets.ps1
```

This writes `assets/icon.png`, `assets/adaptive-icon.png`, `assets/splash.png`,
and `assets/favicon.png`, all wired in `app.json`.

## EAS Build (preview / production)

The `eas.json` ships three channels. To produce installable binaries:

```bash
npm i -g eas-cli
eas login
eas init                  # writes the real projectId into app.json

# Android: installable APK for testers
eas build --profile preview --platform android

# Android: Play Store App Bundle (.aab)
eas build --profile production --platform android

# iOS
eas build --profile production --platform ios
```

`preview` builds an **APK** (sideloadable on any Android phone); `production`
builds an **AAB** for the Play Store. `EXPO_PUBLIC_API_URL` is baked per channel
in `eas.json` — update those to your real hosts before shipping.

### Validate before building

```bash
npm run typecheck                       # tsc --noEmit (must be clean)
npx expo-doctor                         # 18/18 checks
npx expo export --platform android      # confirms the JS bundle builds
```

## What's intentionally NOT in Phase 0

- Real Stripe payments (planned for Phase 1).
- Push notifications (Expo Notifications wires up in Phase 1).
- Offline-first cart (React Query persist is set up; full offline writes need a
  mutation queue — Phase 2).
- App Attest / Play Integrity (Phase 3 — needed before opening up promos).

## Troubleshooting

- **"Network request failed"** on the phone → almost always the CORS origin or
  the LAN IP. Confirm you can hit `http://<LAN_IP>:8000/healthz` from the
  phone's browser.
- **"refresh failed" / signed out after a few minutes** → rotation is working;
  the refresh token was probably reused (open the app on two devices with the
  same account). This is by design.
- **Stale data after backend changes** → kill the app, or shake to open the
  Expo dev menu → "Reload".

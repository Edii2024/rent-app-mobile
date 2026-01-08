# React Native (rent-app) — Quick Setup & Git Guide

This document covers local setup, running the app, common troubleshooting, and recommended Git workflow for the `react-native-app` in this workspace.

## Overview
- Project: `react-native-app` (Expo / React Native)
- Primary folders: `src/` (screens, services, components), `assets/`, and project config files (`app.json`, `package.json`).

## Prerequisites
- Node.js (LTS recommended)
- npm or yarn
- Expo CLI (if using Expo): `npm install -g expo-cli` or use `npx expo` commands
- Android Studio / Xcode if running on emulators/simulators
- Git for source control

## Local setup
1. Install dependencies

```bash
cd react-native-app
npm install
# or
# yarn install
```

2. Start the dev server / Metro

```bash
npm start
# or for expo
npx expo start
```

3. Run on a device/emulator
- Android (Expo):

```bash
npx expo run:android
# or open Expo DevTools and press 'a'
```

- iOS (macOS):

```bash
npx expo run:ios
# or open Expo DevTools and press 'i'
```

- Web (if available):

```bash
npm run web
```

## Environment / API configuration
- The app calls the backend API via the `src/services` API client (see `src/services/api.js`). Update the base URL or environment variables as appropriate for your environment.
- Recommended pattern: create a `.env` (or platform config) with a variable like `API_BASE_URL` and reference it in `src/services/api.js`.

Example `.env` (local):

```env
REACT_NATIVE_API_URL=https://dev.example.com/api
```

## Payment / Subscription notes (ModemPay)
- The app uses `subscriptionService.initiateSubscriptionPayment`, `verifySubscriptionPayment`, and `activateSubscription` (see `src/services`).
- If ModemPay webhooks are used, ensure the backend webhook endpoint (`/api/subscription-payments/webhook`) is publicly reachable and the `MODEMPAY_WEBHOOK_SECRET` matches the dashboard value.
- For local development, use a tunnel (ngrok) and update ModemPay webhook/callback URLs to `https://<ngrok-id>.ngrok.io/api/subscription-payments/webhook`.

## Common commands
- Install deps: `npm install`
- Start dev server: `npm start` or `npx expo start`
- Run Android: `npx expo run:android`
- Run iOS: `npx expo run:ios`
- Lint (if configured): `npm run lint`
- Tests (if any): `npm test`

## Git workflow & commit guidelines
- Branch naming:
  - Features: `feature/<short-description>`
  - Bugfixes: `bugfix/<short-description>`
  - Hotfixes: `hotfix/<short-description>`
- Commit message format (recommended):

```
<type>(scope): short summary

Longer description (optional).

Refs: #<issue-number>
```

Where `type` is one of `feat`, `fix`, `chore`, `docs`, `refactor`, `test`.

- Pull Request checklist:
  - Title describes the change clearly
  - Linked to issue or context where relevant
  - Includes screenshots or steps to verify UI changes
  - CI passes (lint/tests)
  - Changes limited to relevant files

## Best practices
- Keep components small and focused in `src/components/`.
- Keep API logic in `src/services/` and avoid network calls directly in UI components.
- Use `useAuthStore` / central store for auth state (already used in this project).
- When working on payments: test both webhook-driven and client-verify flows. If webhooks are unreliable in local dev, the app includes verification endpoints and polling that can be used to finalize subscriptions.

## Troubleshooting
- Metro bundler stale cache:

```bash
npm start -- --reset-cache
```

- If the app cannot reach backend: verify `REACT_NATIVE_API_URL` and CORS settings on backend.
- If ModemPay sandbox hosts don't resolve (DNS errors), either:
  - Use the reachable test host provided by ModemPay and set `MODEMPAY_BASE_URL_TEST` on the backend, or
  - Use ngrok to expose your backend and configure ModemPay to use that tunnel.

## Where to find things
- Services/API client: `src/services/api.js`
- Subscription flow screens: `src/screens/PlanSelectionScreen.js`, `src/screens/SubscriptionPaymentScreen.js`
- Navigation: `src/navigation/RootNavigator.js`

---

If you'd like, I can also:
- Add a sample `.env.example` to `react-native-app`.
- Add a brief CONTRIBUTING.md with the Git workflow summarized above.

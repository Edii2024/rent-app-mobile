Expo performance troubleshooting

Quick steps to recover if Expo Go is slow or frozen:

1. Start with a clean cache

```bash
# Clear Metro + Expo cache
npx expo start -c
```

2. Disable remote JS debugging in the Expo client (shake device → Debug Remote JS) — remote debugging runs JS in Chrome and is much slower.

3. Use production-like bundling for testing performance

```bash
npm run start:prod
# or
expo start --no-dev --minify
```

4. Reduce Metro workers on low-memory machines (Windows)

Create/modify `metro.config.js` to limit workers.

5. Avoid heavy logs in development

- Remove or guard frequent `console.log` calls (network polling or animation frames).

6. If using Expo Go, prefer a real device on the same network and avoid Wi‑Fi hotspots with poor throughput.

7. When all else fails, build a local dev client or run the app in an emulator with a release build:

```bash
# Android release local build (slower but faster runtime)
expo run:android --variant=release
```

Notes on packages and npm errors

- If `npx expo install` fails with peer dependency errors, run with `--legacy-peer-deps` or align `expo` and `@expo/webpack-config` versions.
- On Windows, `watchman` is not available; Metro uses Node watchers which can be slower. Limiting workers helps.

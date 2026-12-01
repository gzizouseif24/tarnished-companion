# Tarnished Companion

A local-first, offline-capable Elden Ring playthrough companion. Player data stays in the browser and can be exported as JSON.

## Windows setup

1. Install Node.js 20 or newer from nodejs.org.
2. Open PowerShell in this folder.
3. Run `npm install`.
4. Run `npm run dev` and open the displayed local address.
5. To create a production build, run `npm run build`, then `npm run preview`.

The installed PWA works offline after its first successful load. Use the browser's **Install app** action to add it to Windows.

## Privacy and backups

Progress is stored in local browser storage. Use **Data & Settings → Export backup** regularly, especially before clearing browser data or changing browsers.

## Verification

- `npm run build` — type-check and production build
- `npm test` — unit tests

This release is a polished vertical slice, not a claim of comprehensive game-data coverage. See `DATA_COVERAGE.md` and `IMPLEMENTATION_STATUS.md`.

# Architecture

## Runtime

The application is a client-only React PWA built with Vite and strict TypeScript. React Router owns URL navigation. Zustand owns player state and persists it under the versioned `tarnished-companion-v1` key. A generated service worker caches the application shell for offline use.

## Domain separation

- `src/data.ts`: immutable, versioned reference records.
- `src/types.ts`: domain contracts.
- `src/store.ts`: profiles and player-owned progression only.
- `src/App.tsx`: responsive feature routes and interaction surfaces.

Reference records use stable semantic IDs. Profile records refer to those IDs, so a future dataset update does not rewrite player data. Custom records and corrections should live in a separate overlay store.

## Persistence roadmap

The vertical slice uses versioned local storage for a zero-failure bootstrap. Before large datasets or media are added, reference tables and progression events should move to Dexie/IndexedDB with explicit `version(n).stores(...)` migrations. The JSON export envelope already has a `version` field for importer migrations.

## Adapter boundaries

Future data ingestion adapters should emit the normalized domain schema plus source provenance and validation findings. UI routes never read a remote API directly. Map renderers should accept normalized marker layers so tile providers can be changed without altering progression logic.

## Failure safety

All edits are immediate and local. Imports validate the envelope before requesting explicit replacement confirmation. Unknown game facts are omitted rather than inferred.

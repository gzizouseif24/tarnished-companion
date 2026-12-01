# Architecture

## Runtime

The application is a client-only React PWA built with Vite and strict TypeScript. React Router owns URL navigation. Zustand owns player state and persists it under the versioned `tarnished-companion-v1` key. A generated service worker caches the application shell for offline use.

## Domain separation

- `pipeline/`: Python (stdlib only) ingestion. It fetches pinned sources, normalises them, verifies them against independent registries, and writes `src/data/generated/*.json` plus `DATA_COVERAGE.md`.
- `src/data.ts`: typed access to the generated datasets, plus lookups and region ordering. No hand-entered records.
- `src/types.ts`: domain contracts.
- `src/store.ts`: profiles and player-owned progression only. It is versioned (v2), with `normalizeProfile` validating everything loaded from storage or backups.
- `src/ui.tsx`: shell, navigation, global search and shared components.
- `src/pages/*`: feature routes.

Reference records use stable IDs derived from game identifiers: boss-defeat flags, item IDs and grace flags. Profile records refer to those IDs, so a future dataset update does not rewrite player data. Custom records and corrections should live in a separate overlay store.

## Persistence roadmap

Progress uses versioned local storage. The reference data (about 1.1 MB of JSON, 210 KB gzipped) is bundled and precached for offline use. If media or much larger datasets are added, reference tables and progression events should move to Dexie/IndexedDB with explicit `version(n).stores(...)` migrations. The JSON export envelope already has a `version` field for importer migrations.

## Adapter boundaries

Future data ingestion adapters should emit the normalized domain schema plus source provenance and validation findings. UI routes never read a remote API directly. Map renderers should accept normalized marker layers so tile providers can be changed without altering progression logic.

## Failure safety

All edits are immediate and local. Imports validate the envelope before requesting explicit replacement confirmation. Unknown game facts are omitted rather than inferred.

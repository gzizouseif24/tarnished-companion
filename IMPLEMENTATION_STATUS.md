# Implementation Status

Updated: 2026-12-01

## Working in v0.1

- Responsive desktop/mobile navigation and global Ctrl+K search.
- Multiple independent playthroughs with instant profile switching.
- Local automatic persistence and installable offline PWA shell.
- Dashboard with clickable metrics, next-objective explanation, quests, notes, and regional summaries.
- Boss filters and four-state encounter tracking across a base/DLC starter dataset.
- Structured quest steps, seven quest states, and three spoiler modes.
- Collection acquisition tracking and category filters.
- Character attributes and verified equip-load threshold calculation.
- Versioned JSON backup export, validation, and confirmed restore.
- Empty/unavailable map state that does not fabricate tiles or coordinates.

## Partial

- Dataset breadth is intentionally limited; see `DATA_COVERAGE.md`.
- Recommendation is a visible rule-based vertical slice, not the complete rules engine.
- Character planner covers manual attributes and equip load, not derived game formulas.
- Persistence is versioned browser storage; Dexie migration is planned before bulk reference data.

## Not yet implemented

Licensed world-map tiles and markers; full encyclopedia; NPC and dungeon routes; branching dependency graph; equipment slots; upgrade materials calculator; official achievements; compact second-monitor mode; user-arrangeable dashboard; custom entries; archive/NG+ carry-over flow; Playwright suite.

# Data sources and policy

All reference data is produced by the pipeline in `pipeline/`, which runs against pinned source revisions. Nothing in `src/data/generated/` is written by hand. Coverage and verification results are in `DATA_COVERAGE.md`.

## Sources

| Source | Revision | Licence | Shipped? | Used for |
|---|---|---|---|---|
| [CyberGiant7/Elden-Ring-Automatic-Checklist](https://github.com/CyberGiant7/Elden-Ring-Automatic-Checklist) | `be4060d` | MIT | Yes | Game-ID lists for weapons, armor, talismans, Ashes of War, spells, Spirit Ashes, crystal tears, gestures, cookbooks, bell bearings, whetblades, Sites of Grace; boss-defeat flags |
| [Gobluebro/Elden-Ring-Checklist](https://github.com/Gobluebro/Elden-Ring-Checklist) | `4682d46` | MIT | Yes | Quest steps, collectible pickup locations, legendary-item achievement requirements; boss cross-check |
| [Elden Ring Wiki on Fandom](https://eldenring.fandom.com) (MediaWiki API) | page revision IDs are stored with each record | CC BY-SA 3.0 | Yes, attributed | Boss encounter list, boss drops/runes, armor sets, key items, NPC index, dungeon categories, achievements |
| [The Grand Archives CT](https://github.com/The-Grand-Archives/Elden-Ring-CT-TGA) | `393c439` | none stated | **No** (audit only) | Boss, grace, cookbook, bell-bearing and whetblade flag tables used to verify completeness |
| [soulsmods/Paramdex](https://github.com/soulsmods/Paramdex) | `ff7245e` | none stated | **No** (audit only) | `GameAreaParam` boss-arena registry used to verify boss completeness |
| [Carian Archive](https://github.com/AsteriskAmpersand/Carian-Archive) / [Impaler's Archive](https://github.com/ividyon/Impalers-Archive) | `e834a99` / `23fdb0e` | game text (FromSoftware) | Names only | Verifying item names by game ID and locating dungeons by map ID. Item, place and dungeon **names** (factual identifiers) are used; no descriptions or flavour text are redistributed |

Sources that were evaluated and not used:

- **EldenRingDatabase/erdb:** base game only, last updated for game version 1.10.
- **deliton/eldenring-api (fan API):** incomplete, and has no Shadow of the Erdtree data.
- **The Kaggle "Ultimate Elden Ring" datasets:** require an authenticated download.
- **Fextralife:** content is not openly licensed.
- **Repositories with no licence or a GPL licence:** used only as audit references or skipped.

## Pipeline contract

1. **Fetch** only permitted data. Git sources are cloned sparsely at a pinned commit (`pipeline/sources.json`). Wiki pages are fetched via the MediaWiki API and cached with their revision IDs in `pipeline/.cache/` (not committed).
2. **Identity** comes from game IDs wherever they exist: boss-defeat event flags, item IDs, grace flags and map IDs. Names never serve as primary keys.
3. **Normalise and deduplicate.** For example, a source listing the same item ID in both its base and DLC files keeps one record, and the removal is logged in `pipeline/reports/items.json`.
4. **Validate** names against the in-game text by ID. Known source typos are corrected only when an in-game name matches closely, and each correction is logged.
5. **Verify** against independent registries (TGA, GameAreaParam, Fandom stated totals) and write `pipeline/reports/*.json`.
6. **Audit:** `pipeline/audit.py` writes `DATA_COVERAGE.md` and the in-app coverage table. A category can only be marked complete when an independent reference confirms it.

Run everything with:

```bash
python3 pipeline/run.py
```

The pipeline needs only Python 3.11+ and git. It never executes code from the downloaded sources: Gobluebro's TypeScript lists are parsed as data.

## Attribution

Wiki-derived fields are © Elden Ring Wiki on Fandom contributors, licensed CC BY-SA 3.0, and each record links back to its page. Elden Ring and Shadow of the Erdtree are trademarks of FromSoftware / Bandai Namco. This is an unofficial fan tool.

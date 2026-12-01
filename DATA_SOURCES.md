# Data sources and policy

All reference data is produced by the pipeline in `pipeline/`, which runs against pinned source revisions. Nothing in `src/data/generated/` is written by hand. Coverage and verification results are in `DATA_COVERAGE.md`.

## Sources

| Source | Revision | Licence | Shipped? | Used for |
|---|---|---|---|---|
| [CyberGiant7/Elden-Ring-Automatic-Checklist](https://github.com/CyberGiant7/Elden-Ring-Automatic-Checklist) | `be4060d` | MIT | Yes | Game-ID lists for weapons, armor, talismans, Ashes of War, spells, Spirit Ashes, crystal tears, gestures, cookbooks, bell bearings, whetblades, Sites of Grace; boss-defeat flags |
| [Gobluebro/Elden-Ring-Checklist](https://github.com/Gobluebro/Elden-Ring-Checklist) | `4682d46` | MIT | Yes | Quest steps, collectible pickup locations, legendary-item achievement requirements; boss cross-check |
| [Elden Ring Wiki on Fandom](https://eldenring.fandom.com) (MediaWiki API) | page revision IDs are stored with each record | CC BY-SA 3.0 | Yes, attributed | Boss encounter list, boss drops/runes, armor sets, key items, NPC index, dungeon categories, achievements |
| [CreateDDy/EldenRing_MapInteractive](https://github.com/CreateDDy/EldenRing_MapInteractive) | `d91f036` | MIT | Yes | Site of Grace, dungeon and evergaol positions on the world-map images |
| World-map images (Elden Ring Wiki files) | image timestamps recorded in `public/maps/manifest.json` | FromSoftware artwork | **No.** Downloaded locally by `npm run maps`; `public/maps/` and `dist/maps/` are git-ignored | Background for the grace map |
| [The Grand Archives CT](https://github.com/The-Grand-Archives/Elden-Ring-CT-TGA) | `393c439` | none stated | **No** (audit only) | Boss, grace, cookbook, bell-bearing and whetblade flag tables used to verify completeness |
| [soulsmods/Paramdex](https://github.com/soulsmods/Paramdex) | `ff7245e` | none stated | **No** (audit only) | `GameAreaParam` boss-arena registry used to verify boss completeness |
| [Carian Archive](https://github.com/AsteriskAmpersand/Carian-Archive) / [Impaler's Archive](https://github.com/ividyon/Impalers-Archive) | `e834a99` / `23fdb0e` | game text (FromSoftware) | Names only | Verifying item names by game ID and locating dungeons by map ID. Item, place and dungeon **names** (factual identifiers) are used; no descriptions or flavour text are redistributed |

Sources that were evaluated and not used:

- **EldenRingDatabase/erdb:** base game only, last updated for game version 1.10.
- **deliton/eldenring-api (fan API):** incomplete, and has no Shadow of the Erdtree data.
- **The Kaggle "Ultimate Elden Ring" datasets:** require an authenticated download.
- **Fextralife:** content is not openly licensed.
- **Repositories with no licence or a GPL licence:** used only as audit references or skipped.

## Map calibration

- **Lands Between and Underground:** grace positions are fitted with an affine transform to the 38 graces that also appear on the wiki's own interactive map (`Map:Lands Between`). The median error is 10.8 px on a 9,644 px image. The underground map shares the same frame (identical dimensions, checked visually).
- **Realm of Shadow:** positions use a uniform-scale fit, chosen so that all 94 DLC graces land on land, with ties broken by nearby wiki markers (`pipeline/calibrate_dlc.py`, parameters stored in `pipeline/sources.json`). They are accurate to within a few hundred image pixels, and the app labels this layer as approximate.
- **Removed graces:** graces with no known position are removed and listed in `DATA_COVERAGE.md`.
- **Dungeons (`build_map_places.py`):** placed from the same position data, otherwise at a Site of Grace of the same name, otherwise (legacy dungeons) at the centre of their own graces.
- **NPCs:** placed at the *first* location in their wiki infobox, only when that names a specific place on the map. That place can be a grace, a dungeon, a sub-area with its own graces, or a place whose graces are named after it ("Redmane Castle" → "Redmane Castle Plaza"). Places whose name repeats (e.g. two "Artist's Shack") are resolved by the NPC's region, or left unpinned. Region-only locations are never pinned.

## Item hints

Hints for key items and the items behind the four Legendary achievements come from each item's "Acquisition" section on the wiki (CC BY-SA 3.0). The area step uses the section's own "Location:" label, or the first known place name in the text.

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

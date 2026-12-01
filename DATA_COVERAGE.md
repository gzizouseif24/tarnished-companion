# Dataset coverage

Generated 2026-12-01T16:04:27Z by `pipeline/audit.py`. Do not edit by hand: run `python3 pipeline/run.py`.

**Status vocabulary**

- **Complete (…-verified):** every entry the independent reference contains is present. The reference type is named in brackets.
- **Complete vs source:** all source entries are present, but some game-text entries remain unconfirmed and are listed.
- **Partial (source-limited):** no authoritative total exists in the sources available to this pipeline, so completeness cannot be claimed.

| Category | Status | Imported | Base | DLC | Expected / reference |
|---|---|---:|---:|---:|---|
| Boss encounters | Complete (registered encounters) | 217 | 167 | 50 | 209 registered boss-defeat flags (167 base / 42 DLC) — union of TGA flag table (207), CyberGiant7 flags (167) and GameAreaParam arena rows (210); Fandom lists 166 base + 42 DLC |
| Weapons & shields | Complete vs source; 10 unconfirmed | 479 | 377 | 102 | Every obtainable weapons & shields ID named in the in-game text |
| Armor pieces | Complete vs source; 21 unconfirmed | 704 | 571 | 133 | Every obtainable armor pieces ID named in the in-game text |
| Talismans | Complete vs source; 3 unconfirmed | 154 | 115 | 39 | Every obtainable talismans ID named in the in-game text |
| Ashes of War | Complete vs source; 7 unconfirmed | 116 | 91 | 25 | Every obtainable ashes of war ID named in the in-game text |
| Sorceries & incantations | Complete (ID-verified) | 213 | 171 | 42 | Every obtainable sorceries & incantations ID named in the in-game text |
| Spirit Ashes | Complete (ID-verified) | 84 | 64 | 20 | Every obtainable spirit ashes ID named in the in-game text |
| Crystal Tears | Complete (ID-verified) | 40 | 32 | 8 | Every obtainable crystal tears ID named in the in-game text |
| Gestures | Complete vs source; 2 unconfirmed | 53 | 48 | 5 | Every obtainable gestures ID named in the in-game text |
| Sites of Grace | On map: 407 of 419 | 407 | 302 | 105 | TGA flag table: 419 (all 419 present before map filtering) |
| Cookbooks | Complete (flag-verified) | 104 | 59 | 45 | TGA flag table: 105; Fandom states 59 base + 45 DLC |
| Bell Bearings | Complete (flag-verified) | 62 | 52 | 10 | TGA flag table: 62; Fandom states 51 base + 10 DLC |
| Whetblades | Complete (flag-verified) | 6 | 6 | 0 | TGA flag table: 6 |
| Key items | Partial (source-limited) | 109 | 91 | 18 | No complete independent count available; Fandom 'Key Items' list used |
| Dungeons | Complete (game registry) | 107 | 88 | 19 | In-game place-name table: map IDs m10–m43 + evergaol names; plus Fandom dungeon categories |
| NPCs | Partial (source-limited) | 182 | 166 | 16 | No authoritative total; Fandom 'NPCs' list (named characters) |
| NPC questlines & endings | Partial (source-limited) | 43 | 29 | 14 | No authoritative total; Gobluebro checklist |
| Achievements | Complete | 42 | 42 | 0 | Fandom states 42 (Shadow of the Erdtree added none) |
| Major collectibles | Partial (source-limited) | 189 | 113 | 76 | Fandom states 10 Hefty Cracked Pots and 9 Prattling Pates; no stated totals for the others |

## Missing entries, sources and limitations

### Boss encounters

- **Missing / excluded:** None of the registered flags. 8 DLC fights without a defeat flag are included from Fandom (Furnace Golems ×7, Tibia Mariner at Charo's Hidden Grave). Fandom's 22 'unmarked' special enemies are not boss-bar encounters and are excluded.
- **Sources:** TGA (audit), CyberGiant7 (MIT), Paramdex GameAreaParam (audit), Fandom Bosses + boss pages (CC BY-SA)
- **Known limitations:** Runes/drops attached to 110/217 encounters (only where the wiki gives per-location or single-encounter values). Some DLC field bosses resolve only to region level. Two-phase fights are one encounter.

### Weapons & shields

- **Missing / excluded:** in game text, not imported (cut or unconfirmed): 10 (Abundance Twinblade, Abundance and Decay Twinblade, Buckshot Crossbow, Burial Axe, Father Marika's Hammer, Heretic's Hook, Holy Inferno Greatsword, Igon's Harpoon, Royal Soldier Straight Sword, Sharktooth Curved Sword); ammunition (not tracked): 68
- **Sources:** CyberGiant7 game-ID lists (MIT); names verified by ID against in-game text (Carian/Impaler's Archive, audit only)
- **Known limitations:** No per-item acquisition location (wiki infoboxes do not provide it in structured form).

### Armor pieces

- **Missing / excluded:** placeholder/dummy entries: 26; in game text, not imported (cut or unconfirmed): 21 (Brave's Battlewear, Brave's Battlewear (Altered), Brave's Bracer, Brave's Cord Circlet, Brave's Leather Helm, Brave's Legwraps, Deathbed Smalls, Golden Prosthetic, Grass Hair Ornament, Millicent's Boots, Millicent's Gloves, Millicent's Robe…)
- **Sources:** CyberGiant7 game-ID lists (MIT); names verified by ID against in-game text (Carian/Impaler's Archive, audit only)
- **Known limitations:** No per-item acquisition location (wiki infoboxes do not provide it in structured form). Includes 88 altered pieces; 663 pieces grouped into 155 Fandom armor sets.

### Talismans

- **Missing / excluded:** in game text, not imported (cut or unconfirmed): 3 (Broken Finger Stalker Contract, Entwining Umbilical Cord, Petition for Help); placeholder/dummy entries: 1
- **Sources:** CyberGiant7 game-ID lists (MIT); names verified by ID against in-game text (Carian/Impaler's Archive, audit only)
- **Known limitations:** No per-item acquisition location (wiki infoboxes do not provide it in structured form).

### Ashes of War

- **Missing / excluded:** placeholder/dummy entries: 3; in game text, not imported (cut or unconfirmed): 7 (Ash of War: Buckler Parry, Ash of War: Firebreather, Ash of War: Parry, Ash of War: Spinning Chain, Ash of War: Torch Attack, Ashes of War: Invisible Arrow, Ashes of War: Wicked Stance)
- **Sources:** CyberGiant7 game-ID lists (MIT); names verified by ID against in-game text (Carian/Impaler's Archive, audit only)
- **Known limitations:** No per-item acquisition location (wiki infoboxes do not provide it in structured form). TGA duplication-menu flags: 117.

### Sorceries & incantations

- **Missing / excluded:** None
- **Sources:** CyberGiant7 game-ID lists (MIT); names verified by ID against in-game text (Carian/Impaler's Archive, audit only)
- **Known limitations:** No per-item acquisition location (wiki infoboxes do not provide it in structured form). Sorceries 84, incantations 129.

### Spirit Ashes

- **Missing / excluded:** None
- **Sources:** CyberGiant7 game-ID lists (MIT); names verified by ID against in-game text (Carian/Impaler's Archive, audit only)
- **Known limitations:** No per-item acquisition location (wiki infoboxes do not provide it in structured form).

### Crystal Tears

- **Missing / excluded:** None
- **Sources:** CyberGiant7 game-ID lists (MIT); names verified by ID against in-game text (Carian/Impaler's Archive, audit only)
- **Known limitations:** No per-item acquisition location (wiki infoboxes do not provide it in structured form).

### Gestures

- **Missing / excluded:** in game text, not imported (cut or unconfirmed): 2 (Fetal Position, The Carian Oath)
- **Sources:** CyberGiant7 game-ID lists (MIT); names verified by ID against in-game text (Carian/Impaler's Archive, audit only)
- **Known limitations:** No per-item acquisition location (wiki infoboxes do not provide it in structured form).

### Sites of Grace

- **Missing / excluded:** None
- **Sources:** CyberGiant7 (MIT); cross-checked against TGA flags (audit only)
- **Known limitations:** Every grace shown has a map position (407 placed). 12 graces with no known position were removed: Table of Lost Grace, Stranded Graveyard, Auriza Hero's Grave, Auriza Side Tomb, War-Dead Catacombs, Abandoned Cave, Spiritcaller's Cave, Sealed Tunnel, Leyndell Catacombs, Magma Wyrm, Church of Dragon Communion, Sorcerer's Isle. Lands Between and Underground positions are fitted to the wiki map with a median error of 10.8 px over 38 anchors; Realm of Shadow positions are approximate (mean anchor distance 468 px on a 9,472 px map).

### Cookbooks

- **Missing / excluded:** None
- **Sources:** CyberGiant7 (MIT); cross-checked against TGA flags (audit only); Fandom

### Bell Bearings

- **Missing / excluded:** None
- **Sources:** CyberGiant7 (MIT); cross-checked against TGA flags (audit only); Fandom
- **Known limitations:** Fandom's base count (51) differs by one from the game flag tables (52).

### Whetblades

- **Missing / excluded:** None
- **Sources:** CyberGiant7 (MIT); cross-checked against TGA flags (audit only)

### Key items

- **Missing / excluded:** Not verified against game data for: Lord of Blood's Favor (Soaked). Cookbooks, bell bearings, crystal tears and whetblades are tracked as their own categories.
- **Sources:** Fandom Key Items (CC BY-SA); names verified against in-game goods text
- **Known limitations:** Coverage equals the Fandom list; generic consumable keys (e.g. Stonesword Key) are not tracked as unique items.

### Dungeons

- **Missing / excluded:** None found in the game map registry. Fandom-only (overworld-tile) entries kept: Castle Ensis, Lake of Rot, Miquella's Haligtree, Shadow Keep, Church District, Leyndell Catacombs, Subterranean Inquisition Chamber, Fringefolk Hero's Grave, Divine Tower of Liurnia, Divine Tower of West Altus
- **Sources:** In-game place names (audit), Fandom dungeon categories (CC BY-SA); map positions from CreateDDy (MIT)
- **Known limitations:** On the map: 99 of 107 (not placed: Auriza Side Tomb, Auriza Hero's Grave, Sealed Tunnel, War-Dead Catacombs, Divine Tower of Caelid, Leyndell Catacombs, Chapel of Anticipation, Carian Study Hall). Legacy dungeons are pinned at the centre of their own Sites of Grace. Minor landmarks (ruins, churches, shacks) are not treated as dungeons. Region derived from Sites of Grace, boss locations or wiki infobox.

### NPCs

- **Missing / excluded:** Generic enemies, spirit summons and cut characters are excluded.
- **Sources:** Fandom NPCs (CC BY-SA)
- **Known limitations:** On the map at their first wiki-listed location: 80 of 182. Not pinned when that location is a whole region or area (93, including Roundtable Hold residents) or missing (9). Region known for 73/182 NPCs (Fandom only maps prominent NPCs to locations). DLC NPC list is shorter on Fandom than in the game.

### NPC questlines & endings

- **Missing / excluded:** Minor NPC interactions without a multi-step quest are not listed.
- **Sources:** Gobluebro/Elden-Ring-Checklist (MIT)
- **Known limitations:** 481 manual steps. Failure conditions are described in step text but are not modelled as rules.

### Achievements

- **Missing / excluded:** None
- **Sources:** Fandom Achievements and Trophies (CC BY-SA); legendary item requirements from Gobluebro (MIT)

### Major collectibles

- **Missing / excluded:** Talisman Pouches, Stonesword Keys and Larval Tears are not tracked as collectible locations.
- **Sources:** Gobluebro upgrade & collectable lists (MIT)
- **Known limitations:** Golden Seed: 42 (42 locations); Sacred Tear: 12 (12 locations); Scadutree Fragment: 50 (42 locations); Revered Spirit Ash: 25 (23 locations); Cracked Pot: 20 (14 locations); Perfume Bottle: 10 (10 locations); Ritual Pot: 10 (10 locations); Deathroot: 9 (9 locations); Memory Stone: 8 (8 locations); Hefty Cracked Pot: 10 (10 locations); Prattling Pate: 9 (9 locations). Counted as quantity per pickup location.

## Automated checks

| Dataset | Check | Result |
|---|---|---|
| Bosses | Every TGA boss-defeat flag is represented | PASS |
| Bosses | Every CyberGiant7 boss flag is represented | PASS |
| Bosses | 30 achievement bosses (Fandom 'Achievement bosses') | PASS |
| Bosses | Remembrance bosses: 15 base + 10 DLC | PASS |
| Bosses | 7 shardbearer encounters | PASS |
| Bosses | Gobluebro checklist names all covered (count per name) | PASS |
| Bosses | No duplicate IDs | PASS |
| Weapons & shields | Every record's name matches in-game text for its game ID | PASS |
| Armor pieces | Every record's name matches in-game text for its game ID | PASS |
| Talismans | Every record's name matches in-game text for its game ID | PASS |
| Ashes of War | Every record's name matches in-game text for its game ID | PASS |
| Sorceries & incantations | Every record's name matches in-game text for its game ID | PASS |
| Spirit Ashes | Every record's name matches in-game text for its game ID | PASS |
| Crystal Tears | Every record's name matches in-game text for its game ID | PASS |
| Gestures | Every record's name matches in-game text for its game ID | PASS |
| Sites of Grace | Matches TGA flag table (419 entries) | PASS |
| Cookbooks | Matches TGA flag table (105 entries) | PASS |
| Bell Bearings | Matches TGA flag table (62 entries) | PASS |
| Whetblades | Matches TGA flag table (6 entries) | PASS |
| Achievements | 42 achievements | PASS |
| Achievements | All boss achievements linked to a boss encounter | PASS |

## Not available in this release

- **World map tiles and marker coordinates:** no openly licensed source with verified coordinates was found.
- **Per-item acquisition locations:** the wiki keeps these as prose, not structured fields, and they are not inferred.
- **Merchant inventories, upgrade-material calculator, derived stat formulas:** not yet ingested.

Source licences and pinned revisions are listed in `DATA_SOURCES.md` and `pipeline/sources.json`.

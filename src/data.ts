/**
 * Reference data. Every record comes from the generated datasets in ./data/generated,
 * produced by the pipeline in /pipeline (see DATA_SOURCES.md and DATA_COVERAGE.md). Nothing here is hand-entered.
 */
import type { Achievement, Boss, Collectible, Dungeon, Grace, Item, MapLayer, Npc, Quest } from './types';
import bossesJson from './data/generated/bosses.json';
import questsJson from './data/generated/quests.json';
import weaponsJson from './data/generated/weapons.json';
import armorJson from './data/generated/armor.json';
import talismansJson from './data/generated/talismans.json';
import ashesJson from './data/generated/ashes_of_war.json';
import spiritJson from './data/generated/spirit_ashes.json';
import spellsJson from './data/generated/spells.json';
import tearsJson from './data/generated/crystal_tears.json';
import gesturesJson from './data/generated/gestures.json';
import cookbooksJson from './data/generated/cookbooks.json';
import bellJson from './data/generated/bell_bearings.json';
import whetJson from './data/generated/whetblades.json';
import keyJson from './data/generated/key_items.json';
import gracesJson from './data/generated/graces.json';
import dungeonsJson from './data/generated/dungeons.json';
import npcsJson from './data/generated/npcs.json';
import collectiblesJson from './data/generated/collectibles.json';
import achievementsJson from './data/generated/achievements.json';
import coverageJson from './data/generated/coverage.json';
import mapJson from './data/generated/map.json';
import hintsJson from './data/generated/hints.json';

type Dataset<T> = { meta: Record<string, unknown>; records: T[] };
const recs = <T,>(d: unknown) => (d as Dataset<T>).records;

export const bosses = recs<Boss>(bossesJson);
export const quests = recs<Quest>(questsJson);
export const graces = recs<Grace>(gracesJson);
/** World-map layers. Tiles are generated locally by `npm run maps` into public/maps (not committed). */
export const mapLayers = (mapJson as unknown as { layers: Record<MapLayer, { label: string; width: number; height: number; approximate: boolean }> }).layers;
export const dungeons = recs<Dungeon>(dungeonsJson);
export const npcs = recs<Npc>(npcsJson);
export const collectibles = recs<Collectible>(collectiblesJson);
export const achievements = recs<Achievement>(achievementsJson);

/** Two-step acquisition hints for key and legendary items, keyed by item id (wiki 'Acquisition' sections, CC BY-SA). */
export type Hint = { area: string | null; text: string; group: string; wiki: string };
export const hints = (hintsJson as unknown as { hints: Record<string, Hint> }).hints;

/** Collection tabs, in display order. Each maps to one generated dataset. */
export const itemCategories: { key: string; label: string; items: Item[] }[] = [
  { key: 'weapons', label: 'Weapons & shields', items: recs<Item>(weaponsJson) },
  { key: 'armor', label: 'Armor', items: recs<Item>(armorJson) },
  { key: 'talismans', label: 'Talismans', items: recs<Item>(talismansJson) },
  { key: 'ashes', label: 'Ashes of War', items: recs<Item>(ashesJson) },
  { key: 'spirit', label: 'Spirit Ashes', items: recs<Item>(spiritJson) },
  { key: 'spells', label: 'Sorceries & incantations', items: recs<Item>(spellsJson) },
  { key: 'tears', label: 'Crystal Tears', items: recs<Item>(tearsJson) },
  { key: 'key', label: 'Key items', items: recs<Item>(keyJson) },
  { key: 'cookbooks', label: 'Cookbooks', items: recs<Item>(cookbooksJson) },
  { key: 'bells', label: 'Bell Bearings', items: recs<Item>(bellJson) },
  { key: 'whetblades', label: 'Whetblades', items: recs<Item>(whetJson) },
  { key: 'gestures', label: 'Gestures', items: recs<Item>(gesturesJson) },
];
export const items: Item[] = itemCategories.flatMap(c => c.items);

export type CoverageRow = { cat: string; status: string; actual: number; base: number; dlc: number; expected: string; missing: string; limits: string };
export const coverage = (coverageJson as unknown as { generated: string; rows: CoverageRow[] });

/** Region order follows the game's progression; anything unknown sorts last. */
const REGION_ORDER = ['Roundtable Hold', 'Limgrave', 'Weeping Peninsula', 'Liurnia of the Lakes', 'Caelid', 'Altus Plateau', 'Mt. Gelmir', 'Leyndell',
  'Underground', 'Mountaintops of the Giants', 'Consecrated Snowfield', "Miquella's Haligtree", 'Crumbling Farum Azula',
  'Gravesite Plain', 'Scadu Altus', 'Cerulean Coast', 'Jagged Peak', 'Abyssal Woods', 'Rauh Base', 'Enir-Ilim', 'Realm of Shadow'];
export const regionRank = (r: string) => { const i = REGION_ORDER.indexOf(r); return i < 0 ? 99 : i; };
export const sortRegions = (rs: Iterable<string>) => [...new Set(rs)].sort((a, b) => regionRank(a) - regionRank(b) || a.localeCompare(b));
export const bossRegions = sortRegions(bosses.map(b => b.region));
export const graceRegions = sortRegions(graces.map(g => g.region));

export const bossById = new Map(bosses.map(b => [b.id, b]));
export const itemById = new Map(items.map(i => [i.id, i]));
export const totals = {
  bosses: bosses.length, items: items.length, quests: quests.length, graces: graces.length, dungeons: dungeons.length,
  npcs: npcs.length, collectibles: collectibles.length, achievements: achievements.length,
};

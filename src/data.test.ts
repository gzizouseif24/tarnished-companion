import { describe, expect, it } from 'vitest';
import { achievements, bossById, bosses, collectibles, coverage, dungeons, graces, hints, itemById, itemCategories, items, mapLayers, npcs, quests } from './data';

describe('generated reference data', () => {
  it('has unique ids within and across collections', () => {
    const all = [...bosses, ...items, ...graces, ...dungeons, ...npcs, ...quests, ...collectibles, ...achievements].map(r => r.id);
    expect(new Set(all).size).toBe(all.length);
  });
  it('is not a sample: counts match the audited coverage report', () => {
    const row = (c: string) => coverage.rows.find(r => r.cat === c)!;
    expect(bosses.length).toBe(row('Boss encounters').actual);
    expect(graces.length).toBe(row('Sites of Grace').actual);
    expect(itemCategories.find(c => c.key === 'weapons')!.items.length).toBe(row('Weapons & shields').actual);
    expect(bosses.length).toBeGreaterThan(200);
    expect(items.length).toBeGreaterThan(2000);
  });
  it('covers base game and Shadow of the Erdtree in every major category', () => {
    for (const set of [bosses, graces, dungeons, quests, ...itemCategories.filter(c => c.key !== 'whetblades').map(c => c.items)]) {
      expect(set.some(r => r.dlc)).toBe(true);
      expect(set.some(r => !r.dlc)).toBe(true);
    }
  });
  it('treats repeated bosses as separate encounters', () => {
    const nc = bosses.filter(b => b.name === "Night's Cavalry");
    expect(nc.length).toBeGreaterThan(5);
    expect(new Set(nc.map(b => b.location)).size).toBe(nc.length);
  });
  it('has the fields search, filters and grouping rely on', () => {
    for (const b of bosses) { expect(b.region).toBeTruthy(); expect(b.location).toBeTruthy(); expect(b.site).toBeTruthy(); }
    for (const g of graces) { expect(g.region).toBeTruthy(); expect(g.area).toBeTruthy(); }
    for (const d of dungeons) expect(d.region).not.toBe('Unknown');
  });
  it('resolves every cross-reference', () => {
    for (const a of achievements) {
      for (const id of a.bosses ?? []) expect(bossById.has(id)).toBe(true);
      for (const id of a.items ?? []) expect(itemById.has(id)).toBe(true);
    }
    for (const d of dungeons) for (const id of d.bosses) expect(bossById.has(id)).toBe(true);
    expect(achievements).toHaveLength(42);
    expect(achievements.filter(a => a.description.startsWith('Defeated')).every(a => a.bosses?.length === 1)).toBe(true);
  });
  it('gives every quest step a stable unique id', () => {
    const ids = quests.flatMap(q => q.steps.map(s => s.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('places every shown Site of Grace inside its map image', () => {
    expect(graces.length).toBeGreaterThan(400);
    for (const g of graces) {
      const l = mapLayers[g.map.layer];
      expect(l).toBeTruthy();
      expect(g.map.x).toBeGreaterThanOrEqual(0); expect(g.map.x).toBeLessThan(l.width);
      expect(g.map.y).toBeGreaterThanOrEqual(0); expect(g.map.y).toBeLessThan(l.height);
      expect(g.map.layer === 'dlc').toBe(g.dlc);
    }
  });
  it('places dungeons and NPCs inside their map image, on the right layer', () => {
    const placedD = dungeons.filter(d => d.map), placedN = npcs.filter(n => n.map);
    expect(placedD.length).toBeGreaterThan(90);
    expect(placedN.length).toBeGreaterThan(70);
    for (const r of [...placedD, ...placedN]) {
      const l = mapLayers[r.map!.layer];
      expect(r.map!.x).toBeGreaterThanOrEqual(0); expect(r.map!.x).toBeLessThan(l.width);
      expect(r.map!.y).toBeGreaterThanOrEqual(0); expect(r.map!.y).toBeLessThan(l.height);
    }
    for (const d of placedD) expect(d.map!.layer === 'dlc').toBe(d.dlc);
    for (const n of placedN) expect(n.firstLocation).toBeTruthy();
  });
  it('has a hint for every key item and legendary item', () => {
    const legendary = achievements.flatMap(a => a.items ?? []);
    const key = itemCategories.find(c => c.key === 'key')!.items.map(i => i.id);
    for (const id of [...key, ...legendary]) expect(hints[id]?.text.length).toBeGreaterThan(10);
    for (const id of Object.keys(hints)) expect(itemById.has(id)).toBe(true);
  });
});

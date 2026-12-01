import { describe, expect, it } from 'vitest';
import { achievements, bossById, bosses, collectibles, coverage, dungeons, graces, itemById, itemCategories, items, npcs, quests } from './data';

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
});

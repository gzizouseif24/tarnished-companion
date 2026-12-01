import { beforeEach, describe, expect, it } from 'vitest';
import { bossById, itemById, quests } from './data';
import { activeProfile, makeProfile, normalizeProfile, useStore } from './store';
import { loadClass, parseBackup } from './pages/System';

const v1Profile = {
  id: 'p1', name: 'First Journey', character: 'Aster', className: 'Vagabond', level: 47, journey: 1, createdAt: '2026-01-01T00:00:00Z',
  bosses: { 'margit-stormveil': 'defeated', godrick: 'defeated', 'red-wolf': 'encountered', bogus: 'not-a-status' },
  quests: { ranni: { status: 'in-progress', steps: [true, true, false] } },
  items: { claymore: true, 'green-turtle': true, moonveil: false },
  notes: 'note', deaths: 18, stats: { vigor: 30, mind: 12, endurance: 20, strength: 27, dexterity: 18, intelligence: 9, faith: 9, arcane: 7 },
  equipmentWeight: 35.7, maxEquipLoad: 65.6,
};

describe('profile migration and validation', () => {
  it('maps v1 starter ids onto real dataset ids', () => {
    const p = normalizeProfile(v1Profile)!;
    for (const id of Object.keys(p.bosses)) expect(bossById.has(id)).toBe(true);
    for (const id of Object.keys(p.items)) expect(itemById.has(id)).toBe(true);
    expect(p.bosses['boss-10000800']).toBe('defeated');
    expect(Object.keys(p.items)).toHaveLength(2);
    const q = quests.find(x => x.id === Object.keys(p.quests)[0]);
    expect(q?.name).toContain('Age of Stars');
    expect(p.quests[q!.id]).toEqual({ status: 'in-progress', steps: {} });
    expect(p.graces).toEqual({});
  });
  it('rejects or sanitises malformed input', () => {
    expect(normalizeProfile(null)).toBeNull();
    expect(normalizeProfile({ name: 'no id' })).toBeNull();
    const p = normalizeProfile({ id: 'x', level: 'high', stats: { vigor: 500 }, bosses: [] })!;
    expect(p.level).toBe(1);
    expect(p.stats.vigor).toBe(99);
    expect(p.bosses).toEqual({});
  });
  it('validates backup envelopes', () => {
    expect('error' in parseBackup({ format: 'other', version: 1, profiles: [v1Profile] })).toBe(true);
    expect('error' in parseBackup({ format: 'tarnished-companion', version: 9, profiles: [v1Profile] })).toBe(true);
    expect('error' in parseBackup({ format: 'tarnished-companion', version: 1, profiles: [{ broken: true }] })).toBe(true);
    const ok = parseBackup({ format: 'tarnished-companion', version: 1, profiles: [v1Profile] });
    expect('profiles' in ok && ok.profiles[0].bosses['boss-10000850']).toBe('defeated');
  });
  it('starts new playthroughs without assumed progress', () => {
    const p = makeProfile('New');
    expect([p.bosses, p.items, p.quests, p.graces, p.collectibles].every(m => Object.keys(m).length === 0)).toBe(true);
  });
});

describe('progress tracking', () => {
  beforeEach(() => { const p = makeProfile('T'); useStore.setState({ profiles: [p], activeId: p.id }); });
  it('tracks quest steps by id and never overrides a failed quest', () => {
    const q = quests[0]; const ids = q.steps.map(s => s.id);
    const st = useStore.getState();
    st.toggleQuestStep(q.id, ids[0], ids);
    expect(activeProfile(useStore.getState()).quests[q.id]).toEqual({ status: 'in-progress', steps: { [ids[0]]: true } });
    st.updateQuest(q.id, 'failed');
    st.toggleQuestStep(q.id, ids[1], ids);
    expect(activeProfile(useStore.getState()).quests[q.id].status).toBe('failed');
    for (const id of ids.slice(2)) st.toggleQuestStep(q.id, id, ids);
    expect(activeProfile(useStore.getState()).quests[q.id].status).toBe('failed');
  });
  it('completes a quest when every step is checked', () => {
    const q = quests[1]; const ids = q.steps.map(s => s.id);
    for (const id of ids) useStore.getState().toggleQuestStep(q.id, id, ids);
    expect(activeProfile(useStore.getState()).quests[q.id].status).toBe('completed');
  });
  it('bulk-marks graces and persists to localStorage', () => {
    useStore.getState().setMany('graces', ['grace-71000', 'grace-71001'], true);
    useStore.getState().toggle('items', 'weapon-3180000');
    expect(Object.keys(activeProfile(useStore.getState()).graces)).toHaveLength(2);
    const saved = JSON.parse(localStorage.getItem('tarnished-companion-v1')!);
    expect(saved.version).toBe(2);
    expect(saved.state.profiles[0].items['weapon-3180000']).toBe(true);
    expect(saved.state.searchOpen).toBeUndefined();
  });
});

describe('equip load', () => {
  it('classifies at the band boundaries', () => {
    expect(loadClass(29.9, 100)).toBe('Light');
    expect(loadClass(30, 100)).toBe('Medium');
    expect(loadClass(70, 100)).toBe('Heavy');
    expect(loadClass(100, 100)).toBe('Overloaded');
  });
});

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { BossStatus, Profile, QuestProgress, QuestStatus, Stats } from './types';

const BOSS_STATUSES: BossStatus[] = ['unseen', 'encountered', 'defeated', 'skipped'];
const QUEST_STATUSES: QuestStatus[] = ['not-started', 'available', 'in-progress', 'blocked', 'completed', 'failed', 'skipped'];
const STAT_KEYS: (keyof Stats)[] = ['vigor', 'mind', 'endurance', 'strength', 'dexterity', 'intelligence', 'faith', 'arcane'];

/** A new playthrough starts empty: no progress is assumed. */
export const makeProfile = (character = 'Tarnished', name = 'Journey 1'): Profile => ({
  id: crypto.randomUUID(), name, character, className: 'Vagabond', level: 1, journey: 1, createdAt: new Date().toISOString(),
  bosses: {}, quests: {}, items: {}, graces: {}, dungeons: {}, collectibles: {}, achievements: {}, notes: '', deaths: 0,
  stats: { vigor: 10, mind: 10, endurance: 10, strength: 10, dexterity: 10, intelligence: 10, faith: 10, arcane: 10 },
  equipmentWeight: 0, maxEquipLoad: 45,
});

// ---- v1 → v2 migration: the v1 starter slice used hand-written IDs; map them to dataset IDs. ----
const V1_BOSS: Record<string, string> = {
  'margit-stormveil': 'boss-10000850', godrick: 'boss-10000800', 'red-wolf': 'boss-14000850', rennala: 'boss-14000800',
  radahn: 'boss-1252380800', morgott: 'boss-11000800', messmer: 'boss-21010800', rellana: 'boss-2048440800', 'divine-beast': 'boss-20000800',
};
const V1_ITEM: Record<string, string> = {
  claymore: 'weapon-3180000', moonveil: 'weapon-9060000', 'green-turtle': 'talisman-536872062', 'mimic-tear': 'spirit-ash-1073948824',
  'carian-slicer': 'spell-1073746264', 'wing-stance': 'ash-of-war-2147895648', 'two-headed-turtle': 'talisman-536877942',
};
const V1_QUEST: Record<string, string> = { ranni: 'quest-ending-age-of-stars-ranni-the-witch', millicent: 'quest-gowry-millicent', ansbach: 'quest-sir-ansbach' };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, d: number, min = -Infinity, max = Infinity) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d);
const str = (v: unknown, d: string) => (typeof v === 'string' ? v : d);
const boolMap = (v: unknown, remap: Record<string, string> = {}) => {
  const out: Record<string, boolean> = {};
  if (isObj(v)) for (const [k, x] of Object.entries(v)) if (x === true) out[remap[k] ?? k] = true;
  return out;
};

/**
 * Validate and normalise an untrusted profile (from storage or an imported backup).
 * Unknown fields are dropped; v1 identifiers and step arrays are migrated. Returns null if unusable.
 */
export function normalizeProfile(raw: unknown): Profile | null {
  if (!isObj(raw) || typeof raw.id !== 'string') return null;
  const base = makeProfile();
  const bosses: Record<string, BossStatus> = {};
  if (isObj(raw.bosses)) for (const [k, v] of Object.entries(raw.bosses)) if (BOSS_STATUSES.includes(v as BossStatus)) bosses[V1_BOSS[k] ?? k] = v as BossStatus;
  const quests: Record<string, QuestProgress> = {};
  if (isObj(raw.quests)) for (const [k, v] of Object.entries(raw.quests)) {
    if (!isObj(v) || !QUEST_STATUSES.includes(v.status as QuestStatus)) continue;
    // v1 stored steps as positional arrays for a different step list; they cannot be mapped, so only the status is kept.
    quests[V1_QUEST[k] ?? k] = { status: v.status as QuestStatus, steps: Array.isArray(v.steps) ? {} : boolMap(v.steps) };
  }
  const stats = { ...base.stats };
  if (isObj(raw.stats)) for (const k of STAT_KEYS) stats[k] = num(raw.stats[k], base.stats[k], 1, 99);
  return {
    id: raw.id, name: str(raw.name, base.name), character: str(raw.character, base.character), className: str(raw.className, base.className),
    level: num(raw.level, 1, 1, 713), journey: num(raw.journey, 1, 1, 99), createdAt: str(raw.createdAt, base.createdAt),
    bosses, quests, items: boolMap(raw.items, V1_ITEM), graces: boolMap(raw.graces), dungeons: boolMap(raw.dungeons), collectibles: boolMap(raw.collectibles), achievements: boolMap(raw.achievements),
    notes: str(raw.notes, ''), deaths: num(raw.deaths, 0, 0), stats,
    equipmentWeight: num(raw.equipmentWeight, 0, 0), maxEquipLoad: num(raw.maxEquipLoad, 45, 0.1),
  };
}

export type ToggleKind = 'items' | 'graces' | 'dungeons' | 'collectibles' | 'achievements';
type State = {
  profiles: Profile[]; activeId: string; searchOpen: boolean; toast: string;
  setActive: (id: string) => void; createProfile: (character: string) => void; deleteProfile: (id: string) => void;
  updateBoss: (id: string, status: BossStatus) => void; updateQuest: (id: string, status: QuestStatus) => void;
  toggleQuestStep: (questId: string, stepId: string, stepIds: string[]) => void;
  toggle: (kind: ToggleKind, id: string) => void; setMany: (kind: ToggleKind, ids: string[], value: boolean) => void;
  updateProfile: (p: Partial<Profile>) => void; importData: (profiles: Profile[]) => void;
  setSearchOpen: (v: boolean) => void; clearToast: () => void;
  /** App-wide preferences (not part of a playthrough). */
  showDlc: boolean; spoilers: Spoilers; setShowDlc: (v: boolean) => void; setSpoilers: (v: Spoilers) => void;
};
export type Spoilers = 'none' | 'hints' | 'full';

const first = makeProfile();
const onActive = (s: State, f: (p: Profile) => Profile) => s.profiles.map(p => (p.id === s.activeId ? f(p) : p));
const LABEL: Record<ToggleKind, string> = { items: 'Collection updated', graces: 'Site of Grace updated', dungeons: 'Dungeon updated', collectibles: 'Collectible updated', achievements: 'Achievement updated' };

export const useStore = create<State>()(persist((set) => ({
  profiles: [first], activeId: first.id, searchOpen: false, toast: '', showDlc: true, spoilers: 'hints',
  setShowDlc: (v) => set({ showDlc: v, toast: v ? 'Shadow of the Erdtree content shown' : 'Shadow of the Erdtree content hidden' }),
  setSpoilers: (v) => set({ spoilers: v }),
  setActive: (id) => set({ activeId: id, toast: 'Playthrough changed' }),
  createProfile: (character) => set(s => {
    const p = makeProfile(character, `Journey ${s.profiles.length + 1}`);
    return { profiles: [...s.profiles, p], activeId: p.id, toast: 'New playthrough created' };
  }),
  deleteProfile: (id) => set(s => {
    if (s.profiles.length === 1) return { toast: 'Keep at least one playthrough' };
    const profiles = s.profiles.filter(p => p.id !== id);
    return { profiles, activeId: s.activeId === id ? profiles[0].id : s.activeId, toast: 'Playthrough removed' };
  }),
  updateBoss: (id, status) => set(s => ({ profiles: onActive(s, p => ({ ...p, bosses: { ...p.bosses, [id]: status } })), toast: `Boss marked ${status}` })),
  updateQuest: (id, status) => set(s => ({ profiles: onActive(s, p => ({ ...p, quests: { ...p.quests, [id]: { status, steps: p.quests[id]?.steps ?? {} } } })), toast: 'Quest updated' })),
  toggleQuestStep: (questId, stepId, stepIds) => set(s => ({
    profiles: onActive(s, p => {
      const q = p.quests[questId] ?? { status: 'in-progress' as QuestStatus, steps: {} };
      const steps = { ...q.steps, [stepId]: !q.steps[stepId] };
      const done = stepIds.every(id => steps[id]);
      // Never override a status the player set explicitly (failed, skipped, blocked); only advance not-started/available/in-progress/completed.
      const auto = ['not-started', 'available', 'in-progress', 'completed'].includes(q.status);
      const status: QuestStatus = auto ? (done ? 'completed' : 'in-progress') : q.status;
      return { ...p, quests: { ...p.quests, [questId]: { status, steps } } };
    }), toast: 'Quest step saved',
  })),
  toggle: (kind, id) => set(s => ({ profiles: onActive(s, p => ({ ...p, [kind]: { ...p[kind], [id]: !p[kind][id] } })), toast: LABEL[kind] })),
  setMany: (kind, ids, value) => set(s => ({
    profiles: onActive(s, p => { const m = { ...p[kind] }; for (const id of ids) { if (value) m[id] = true; else delete m[id]; } return { ...p, [kind]: m }; }),
    toast: LABEL[kind],
  })),
  updateProfile: (patch) => set(s => ({ profiles: onActive(s, p => ({ ...p, ...patch })), toast: 'Character saved' })),
  importData: (profiles) => set({ profiles, activeId: profiles[0].id, toast: 'Backup restored' }),
  setSearchOpen: (v) => set({ searchOpen: v }),
  clearToast: () => set({ toast: '' }),
}), {
  name: 'tarnished-companion-v1',
  version: 2,
  storage: createJSONStorage(() => localStorage),
  partialize: (s) => ({ profiles: s.profiles, activeId: s.activeId, showDlc: s.showDlc, spoilers: s.spoilers }),
  migrate: (persisted) => {
    const st = isObj(persisted) ? persisted : {};
    const profiles = (Array.isArray(st.profiles) ? st.profiles : []).map(normalizeProfile).filter((p): p is Profile => !!p);
    if (!profiles.length) profiles.push(makeProfile());
    const activeId = profiles.some(p => p.id === st.activeId) ? (st.activeId as string) : profiles[0].id;
    return { profiles, activeId, showDlc: true, spoilers: 'hints' } as unknown as State;
  },
}));
export const activeProfile = (s: State) => s.profiles.find(p => p.id === s.activeId) ?? s.profiles[0];

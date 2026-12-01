export type BossStatus = 'unseen' | 'encountered' | 'defeated' | 'skipped';
export type QuestStatus = 'not-started' | 'available' | 'in-progress' | 'blocked' | 'completed' | 'failed' | 'skipped';

/** One boss encounter. `flag` is the game's boss-defeat event flag when one exists. */
export type Boss = {
  id: string; flag: number | null; name: string; region: string; area: string; location: string; site: string; dlc: boolean;
  runes?: number; hp?: number; drops?: string[]; remembrance?: boolean; shardbearer?: boolean; achievement?: boolean;
  wiki?: string[]; verification: string; sources: string[];
};
export type QuestStep = { id: string; text: string; dlc?: boolean };
export type Quest = { id: string; name: string; kind: string; dlc: boolean; steps: QuestStep[]; npcs: string[] };

/** A trackable collection entry (equipment, key item, cookbook, gesture, …). */
export type Item = {
  id: string; name: string; category: string; subcategory?: string; group?: string; dlc: boolean;
  set?: string; altered?: boolean; default?: boolean; wiki?: string; gameId?: number | null;
};
export type MapLayer = 'surface' | 'underground' | 'dlc';
export type Grace = { id: string; name: string; region: string; area: string; dlc: boolean; gameId: number; map: { layer: MapLayer; x: number; y: number; approx?: boolean } };
export type MapPos = { layer: MapLayer; x: number; y: number; approx?: boolean };
export type Dungeon = { id: string; name: string; type: string; region: string; area: string; dlc: boolean; bosses: string[]; wiki?: string; map?: MapPos & { how: string } };
export type Npc = { id: string; name: string; dlc: boolean; region?: string; area?: string; wiki: string; firstLocation?: string; map?: MapPos & { near: string } };
export type Collectible = { id: string; name: string; kind: string; quantity: number; where: string; dlc: boolean; region?: string; area?: string; keepsake?: boolean };
export type Achievement = { id: string; name: string; description: string; trophy: string; gamerscore: number; dlc: boolean; bosses?: string[]; items?: string[] };

export type Stats = { vigor: number; mind: number; endurance: number; strength: number; dexterity: number; intelligence: number; faith: number; arcane: number };
export type QuestProgress = { status: QuestStatus; steps: Record<string, boolean> };
export type Profile = {
  id: string; name: string; character: string; className: string; level: number; journey: number; createdAt: string;
  bosses: Record<string, BossStatus>; quests: Record<string, QuestProgress>; items: Record<string, boolean>;
  graces: Record<string, boolean>; dungeons: Record<string, boolean>; collectibles: Record<string, boolean>;
  /** Manually confirmed achievements (those not derivable from bosses or items, e.g. endings). */
  achievements: Record<string, boolean>;
  notes: string; deaths: number; stats: Stats; equipmentWeight: number; maxEquipLoad: number;
};

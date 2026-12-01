import { useRef } from 'react';
import { BookOpen, Check, CircleDot, Download, Flame, Map, PackageSearch, Plus, Upload, UserRound, X } from 'lucide-react';
import { coverage, totals } from '../data';
import { activeProfile, normalizeProfile, useStore } from '../store';
import type { Profile, Stats } from '../types';
import { PageHead, Progress, fmt } from '../ui';

const CLASSES = ['Vagabond', 'Warrior', 'Hero', 'Bandit', 'Astrologer', 'Prophet', 'Samurai', 'Prisoner', 'Confessor', 'Wretch'];
/** Equip-load bands (percentage of maximum load): light < 30, medium < 70, heavy < 100, overloaded ≥ 100. */
export const loadClass = (weight: number, max: number) => {
  const pc = max > 0 ? (weight / max) * 100 : Infinity;
  return pc < 30 ? 'Light' : pc < 70 ? 'Medium' : pc < 100 ? 'Heavy' : 'Overloaded';
};

export function Character() {
  const p = useStore(activeProfile);
  const update = useStore(s => s.updateProfile);
  const load = p.maxEquipLoad > 0 ? (p.equipmentWeight / p.maxEquipLoad) * 100 : 0;
  const cls = loadClass(p.equipmentWeight, p.maxEquipLoad);
  return <>
    <PageHead eyebrow="Character · Status" title={p.character} copy="A manual profile for planning and reference. No connection to the game process." />
    <div className="character-layout">
      <section className="status-card">
        <div className="crest"><UserRound /></div>
        <label>Character name<input value={p.character} onChange={e => update({ character: e.target.value })} /></label>
        <div className="field-row">
          <label>Class<select value={p.className} onChange={e => update({ className: e.target.value })}>{CLASSES.map(c => <option key={c}>{c}</option>)}</select></label>
          <label>Rune level<input type="number" min={1} max={713} value={p.level} onChange={e => update({ level: Math.max(1, +e.target.value || 1) })} /></label>
        </div>
        <label>Deaths (optional)<input type="number" min={0} value={p.deaths} onChange={e => update({ deaths: Math.max(0, +e.target.value || 0) })} /></label>
        <label>Personal note<input value={p.notes} onChange={e => update({ notes: e.target.value })} placeholder="Shown on the overview" /></label>
        <h3>Attributes</h3>
        {(Object.entries(p.stats) as [keyof Stats, number][]).map(([k, v]) => (
          <label className="stat" key={k}><span>{k}</span><input type="number" min="1" max="99" value={v} onChange={e => update({ stats: { ...p.stats, [k]: Math.min(99, Math.max(1, +e.target.value || 1)) } })} /></label>
        ))}
      </section>
      <section className="build-card">
        <small>LOADOUT FORECAST</small><h2>Equip load</h2>
        <div className="load-orb"><strong>{load.toFixed(1)}%</strong><span>{cls} load</span></div>
        <div className="load-inputs">
          <label>Equipped weight<input type="number" step="0.1" min={0} value={p.equipmentWeight} onChange={e => update({ equipmentWeight: Math.max(0, +e.target.value || 0) })} /></label>
          <label>Maximum load<input type="number" step="0.1" min={0.1} value={p.maxEquipLoad} onChange={e => update({ maxEquipLoad: Math.max(0.1, +e.target.value || 0.1) })} /></label>
        </div>
        <Progress value={Math.round(p.equipmentWeight * 10)} total={Math.round(p.maxEquipLoad * 10)} label={`${cls} load`} />
        <p className="disclaimer">Bands: light below 30%, medium below 70%, heavy below 100%, overloaded at 100% or more of maximum load.</p>
      </section>
    </div>
  </>;
}

export function MapPage() {
  return <>
    <PageHead eyebrow="Journey · Cartography" title="World Map" copy="Regional tracking is available on the Graces, Dungeons & NPCs page." />
    <div className="map-placeholder"><div className="map-lines" /><Map /><h2>Map tiles and coordinates not bundled</h2>
      <p>No openly licensed source of map imagery with verified marker coordinates was found, so this build does not draw a map or place markers. Bosses, graces and dungeons are grouped by region instead.</p>
      <div><span><CircleDot /> {totals.bosses} boss encounters</span><span><Flame /> {totals.graces} Sites of Grace</span><span><BookOpen /> {totals.dungeons} dungeons</span></div>
    </div>
  </>;
}

export function Profiles() {
  const profiles = useStore(s => s.profiles);
  const active = useStore(s => s.activeId);
  const setActive = useStore(s => s.setActive);
  const create = useStore(s => s.createProfile);
  const remove = useStore(s => s.deleteProfile);
  return <>
    <PageHead eyebrow="System · Journeys" title="Playthroughs" copy="Keep independent progression for every Tarnished."
      actions={<button className="gold-btn" onClick={() => create(`Tarnished ${profiles.length + 1}`)}><Plus /> New playthrough</button>} />
    <div className="profiles">{profiles.map(p => (
      <article key={p.id} className={p.id === active ? 'active' : ''}>
        <div className="profile-rune">{p.character[0]}</div>
        <div><small>{p.name}</small><h2>{p.character}</h2><p>{p.className} · Level {p.level} · {Object.values(p.bosses).filter(s => s === 'defeated').length} bosses defeated</p></div>
        <button onClick={() => setActive(p.id)}>{p.id === active ? <><Check /> Active</> : 'Continue'}</button>
        <button className="icon-btn danger" onClick={() => { if (confirm(`Delete “${p.character}” and all of its progress?`)) remove(p.id); }} aria-label={`Remove ${p.character}`}><X /></button>
      </article>
    ))}</div>
  </>;
}

/** Validate a parsed backup envelope; returns sanitised profiles or an error message. */
export function parseBackup(d: unknown): { profiles: Profile[] } | { error: string } {
  if (typeof d !== 'object' || d === null) return { error: 'The file is not a JSON object.' };
  const env = d as { format?: unknown; version?: unknown; profiles?: unknown };
  if (env.format !== 'tarnished-companion') return { error: 'This is not a Tarnished Companion backup.' };
  if (typeof env.version !== 'number' || env.version > 2) return { error: 'This backup was made by a newer version of the app.' };
  if (!Array.isArray(env.profiles) || !env.profiles.length) return { error: 'The backup contains no playthroughs.' };
  const profiles = env.profiles.map(normalizeProfile);
  if (profiles.some(p => !p)) return { error: 'One or more playthroughs in the backup are malformed.' };
  return { profiles: profiles as Profile[] };
}

export function SettingsPage() {
  const profiles = useStore(s => s.profiles);
  const importData = useStore(s => s.importData);
  const input = useRef<HTMLInputElement>(null);
  const download = () => {
    const blob = new Blob([JSON.stringify({ format: 'tarnished-companion', version: 2, exportedAt: new Date().toISOString(), profiles }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'tarnished-companion-backup.json'; a.click(); URL.revokeObjectURL(a.href);
  };
  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    let parsed: unknown;
    try { parsed = JSON.parse(await file.text()); } catch { alert('The file is not valid JSON.'); return; }
    const r = parseBackup(parsed);
    if ('error' in r) { alert(r.error); return; }
    if (confirm(`Replace all local playthroughs with the ${r.profiles.length} in this backup?`)) importData(r.profiles);
  };
  return <>
    <PageHead eyebrow="System · Stewardship" title="Data & Settings" copy="Your progression remains in this browser unless you export it." />
    <div className="settings-grid">
      <section className="panel"><Download /><h2>Export a complete backup</h2><p>Download all playthroughs, progression and notes as readable JSON.</p><button className="gold-btn" onClick={download}>Export backup</button></section>
      <section className="panel"><Upload /><h2>Restore from backup</h2><p>Every playthrough is validated first. Existing progress is replaced only after confirmation.</p>
        <input ref={input} hidden type="file" accept="application/json" onChange={upload} /><button onClick={() => input.current?.click()}>Choose backup file</button></section>
      <section className="panel"><PackageSearch /><h2>Reference data</h2><p>{fmt(totals.bosses)} boss encounters, {fmt(totals.items)} items, {totals.graces} Sites of Grace, {totals.dungeons} dungeons, {totals.npcs} NPCs, {totals.quests} questlines, {totals.collectibles} collectible locations and {totals.achievements} achievements.</p></section>
    </div>
    <section className="panel coverage-panel">
      <div className="panel-title"><div><small>AUDITED {coverage.generated.slice(0, 10)}</small><h2>Dataset coverage</h2></div></div>
      <table className="coverage">
        <thead><tr><th>Category</th><th>Status</th><th>Base</th><th>DLC</th><th>Reference</th></tr></thead>
        <tbody>{coverage.rows.map(r => (
          <tr key={r.cat}><td>{r.cat}</td><td className={r.status.startsWith('Complete') ? 'ok' : 'partial'}>{r.status}</td><td>{fmt(r.base)}</td><td>{fmt(r.dlc)}</td><td>{r.expected}<small>{r.missing}</small></td></tr>
        ))}</tbody>
      </table>
      <p className="disclaimer">Sources: game-ID lists from CyberGiant7/Elden-Ring-Automatic-Checklist (MIT); quest steps and collectible locations from Gobluebro/Elden-Ring-Checklist (MIT); boss pages, NPC, dungeon, armor-set, key-item and achievement lists from the Elden Ring Wiki on Fandom (CC BY-SA 3.0). Elden Ring is a trademark of FromSoftware / Bandai Namco; this is an unofficial fan tool.</p>
    </section>
  </>;
}

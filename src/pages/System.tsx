import { useRef } from 'react';
import { Check, Download, Plus, Upload, X } from 'lucide-react';
import { coverage, totals } from '../data';
import { activeProfile, normalizeProfile, useStore } from '../store';
import type { Profile, Stats } from '../types';
import { PageHead, fmt } from '../ui';
import type { Spoilers } from '../store';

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
    <PageHead title="Character" />
    <div className="character-layout">
      <section className="status-card">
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
        <h2>Equip load</h2>
        <div className="load-orb"><strong>{load.toFixed(1)}%</strong><span>{cls} load</span></div>
        <div className="load-inputs">
          <label>Equipped weight<input type="number" step="0.1" min={0} value={p.equipmentWeight} onChange={e => update({ equipmentWeight: Math.max(0, +e.target.value || 0) })} /></label>
          <label>Maximum load<input type="number" step="0.1" min={0.1} value={p.maxEquipLoad} onChange={e => update({ maxEquipLoad: Math.max(0.1, +e.target.value || 0.1) })} /></label>
        </div>
        <p className="disclaimer">Bands: light below 30%, medium below 70%, heavy below 100%, overloaded at 100% or more of maximum load.</p>
      </section>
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
    <PageHead title="Playthroughs"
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
  const showDlc = useStore(s => s.showDlc);
  const setShowDlc = useStore(s => s.setShowDlc);
  const spoilers = useStore(s => s.spoilers);
  const setSpoilers = useStore(s => s.setSpoilers);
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
    <PageHead title="Settings" />
    <section className="card settings">
      <h2>Content</h2>
      <label className="switch-row"><span><b>Show Shadow of the Erdtree content</b><small>Turn off to hide DLC bosses, items, places and quests everywhere.</small></span>
        <input type="checkbox" role="switch" checked={showDlc} onChange={e => setShowDlc(e.target.checked)} /></label>
      <label className="switch-row"><span><b>Quest spoilers</b><small>How much of each quest the journal reveals.</small></span>
        <select value={spoilers} onChange={e => setSpoilers(e.target.value as Spoilers)}><option value="none">Hide unstarted quests</option><option value="hints">Next step only</option><option value="full">All steps</option></select></label>
    </section>
    <section className="card settings">
      <h2>Backup</h2>
      <p className="hint">Progress is saved in this browser only. Export a backup before clearing browser data or switching devices.</p>
      <div className="btn-row">
        <button className="gold-btn" onClick={download}><Download /> Export backup</button>
        <button className="plain-btn" onClick={() => input.current?.click()}><Upload /> Restore backup</button>
        <input ref={input} hidden type="file" accept="application/json" onChange={upload} />
      </div>
    </section>
    <details className="card settings">
      <summary><h2>About the data</h2><small>{fmt(totals.bosses)} bosses · {fmt(totals.items)} items · {totals.graces} graces · {totals.dungeons} dungeons</small></summary>
      <p className="hint">No map is included: no openly licensed map with verified coordinates exists. Item acquisition locations are not included. Audited {coverage.generated.slice(0, 10)}.</p>
      <div className="table-wrap"><table className="coverage">
        <thead><tr><th>Category</th><th>Status</th><th>Base</th><th>DLC</th></tr></thead>
        <tbody>{coverage.rows.map(r => (
          <tr key={r.cat}><td>{r.cat}</td><td className={r.status.startsWith('Complete') ? 'ok' : 'partial'}>{r.status}</td><td>{fmt(r.base)}</td><td>{fmt(r.dlc)}</td></tr>
        ))}</tbody>
      </table></div>
      <p className="hint">Sources: CyberGiant7/Elden-Ring-Automatic-Checklist and Gobluebro/Elden-Ring-Checklist (MIT); Elden Ring Wiki on Fandom (CC BY-SA 3.0). Elden Ring is a trademark of FromSoftware / Bandai Namco; this is an unofficial fan tool.</p>
    </details>
  </>;
}

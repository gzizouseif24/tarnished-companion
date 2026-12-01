import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Boxes, Check, ExternalLink, Flame, Plus, Search, Sparkles, Swords, Trophy } from 'lucide-react';
import { achievements, bossById, collectibles, dungeons, graceRegions, graces, itemById, itemCategories, npcs, sortRegions } from '../data';
import { activeProfile, useStore } from '../store';
import type { Item } from '../types';
import { MoreButton, PageHead, Progress, fmt, matches, usePaged } from '../ui';

const icon = (i: Item) => i.category === 'Weapon' ? <Swords /> : i.category === 'Talisman' ? <Sparkles /> : <Boxes />;

// ---------------------------------------------------------------- armory & items
export function Collections() {
  const p = useStore(activeProfile);
  const toggle = useStore(s => s.toggle);
  const [params, setParams] = useSearchParams();
  const tab = itemCategories.find(c => c.key === params.get('tab')) ?? itemCategories[0];
  const q = params.get('q') ?? '';
  const [sub, setSub] = useState('all');
  const [game, setGame] = useState('all');
  const [state, setState] = useState('all');
  const subs = useMemo(() => [...new Set(tab.items.map(i => i.set ? undefined : i.subcategory).filter(Boolean) as string[])].sort(), [tab]);
  const sets = useMemo(() => [...new Set(tab.items.map(i => i.set).filter(Boolean) as string[])].sort(), [tab]);
  const set = (k: string, v: string) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); setParams(n, { replace: true }); };
  const rows = tab.items.filter(i => (sub === 'all' || i.subcategory === sub || i.set === sub) && (game === 'all' || (game === 'dlc') === i.dlc)
    && (state === 'all' || (state === 'have') === !!p.items[i.id]) && matches(q, i.name, i.subcategory, i.set));
  const { shown, more, showMore, showAll } = usePaged(rows, 60, tab.key + q + sub + game + state);
  const have = tab.items.filter(i => p.items[i.id]).length;
  return <>
    <PageHead eyebrow="Collections · Archive" title="Armory & Relics" copy={`${fmt(itemCategories.reduce((n, c) => n + c.items.length, 0))} items tracked by game ID across ${itemCategories.length} categories, base game and Shadow of the Erdtree.`} />
    <div className="tabs" role="tablist">{itemCategories.map(c => {
      const h = c.items.filter(i => p.items[i.id]).length;
      return <button key={c.key} role="tab" aria-selected={c.key === tab.key} className={c.key === tab.key ? 'active' : ''} onClick={() => { setSub('all'); setParams({ tab: c.key }, { replace: true }); }}>{c.label} <small>{h}/{c.items.length}</small></button>;
    })}</div>
    <Progress value={have} total={tab.items.length} label={tab.label} />
    <div className="toolbar">
      <label><Search /><input placeholder={`Search ${tab.label.toLowerCase()}`} value={q} onChange={e => set('q', e.target.value)} /></label>
      {(subs.length > 1 || sets.length > 0) && <select aria-label="Type" value={sub} onChange={e => setSub(e.target.value)}>
        <option value="all">All types</option>
        {subs.length > 1 && <optgroup label="Type">{subs.map(s => <option key={s}>{s}</option>)}</optgroup>}
        {sets.length > 0 && <optgroup label="Armor set">{sets.map(s => <option key={s}>{s}</option>)}</optgroup>}
      </select>}
      <select aria-label="Game" value={game} onChange={e => setGame(e.target.value)}><option value="all">Base game + DLC</option><option value="base">Base game</option><option value="dlc">Shadow of the Erdtree</option></select>
      <select aria-label="Acquired" value={state} onChange={e => setState(e.target.value)}><option value="all">Acquired + missing</option><option value="have">Acquired</option><option value="missing">Missing</option></select>
    </div>
    <p className="disclaimer">{fmt(rows.length)} shown. Acquisition locations are not bundled; use the wiki link from search results or a guide.</p>
    {rows.length === 0 && <p className="empty">No item matches these filters.</p>}
    <div className="item-grid">{shown.map(i => (
      <article key={i.id} className={p.items[i.id] ? 'acquired' : ''}>
        <div className="item-icon">{icon(i)}</div>
        <div><small>{[i.subcategory ?? i.category, i.set, i.altered ? 'Altered' : '', i.default ? 'Default' : ''].filter(Boolean).join(' · ')}</small><h3>{i.name}</h3>{i.dlc && <span className="dlc">Shadow of the Erdtree</span>}</div>
        <button aria-pressed={!!p.items[i.id]} onClick={() => toggle('items', i.id)}>{p.items[i.id] ? <><Check /> Acquired</> : <><Plus /> Mark acquired</>}</button>
      </article>
    ))}</div>
    <MoreButton more={more} showMore={showMore} showAll={showAll} />
  </>;
}

// ---------------------------------------------------------------- collectibles
export function Collectibles() {
  const p = useStore(activeProfile);
  const toggle = useStore(s => s.toggle);
  const [params, setParams] = useSearchParams();
  const kinds = useMemo(() => [...new Set(collectibles.map(c => c.kind))], []);
  const kind = params.get('kind') && kinds.includes(params.get('kind')!) ? params.get('kind')! : kinds[0];
  const [region, setRegion] = useState('all');
  const list = collectibles.filter(c => c.kind === kind);
  const regions = sortRegions(list.map(c => c.region ?? 'Unspecified'));
  const total = list.reduce((n, c) => n + c.quantity, 0);
  const got = list.filter(c => p.collectibles[c.id]).reduce((n, c) => n + c.quantity, 0);
  return <>
    <PageHead eyebrow="Collections · Pickups" title="Collectibles" copy="Upgrade materials and unique pickups, one entry per location. Stacked pickups count their full quantity." />
    <div className="tabs" role="tablist">{kinds.map(k => {
      const l = collectibles.filter(c => c.kind === k);
      return <button key={k} role="tab" aria-selected={k === kind} className={k === kind ? 'active' : ''} onClick={() => { setRegion('all'); setParams({ kind: k }, { replace: true }); }}>{k} <small>{l.filter(c => p.collectibles[c.id]).reduce((n, c) => n + c.quantity, 0)}/{l.reduce((n, c) => n + c.quantity, 0)}</small></button>;
    })}</div>
    <Progress value={got} total={total} label={kind} />
    <div className="toolbar"><select aria-label="Region" value={region} onChange={e => setRegion(e.target.value)}><option value="all">All regions</option>{regions.map(r => <option key={r}>{r}</option>)}</select></div>
    {regions.filter(r => region === 'all' || r === region).map(r => {
      const rows = list.filter(c => (c.region ?? 'Unspecified') === r);
      return <section className="region-block" key={r}>
        <h2 className="region-head"><span>{r}</span><small>{rows.filter(c => p.collectibles[c.id]).reduce((n, c) => n + c.quantity, 0)} / {rows.reduce((n, c) => n + c.quantity, 0)}</small></h2>
        <div className="check-list">{rows.map(c => (
          <label key={c.id} className={p.collectibles[c.id] ? 'done' : ''}>
            <input type="checkbox" checked={!!p.collectibles[c.id]} onChange={() => toggle('collectibles', c.id)} />
            <span><b>{c.name}{c.quantity > 1 ? ` ×${c.quantity}` : ''}</b>{c.where && <small>{c.where}</small>}</span>
            {c.dlc && <em className="dlc">DLC</em>}
          </label>
        ))}</div>
      </section>;
    })}
    <p className="disclaimer">Locations: Gobluebro/Elden-Ring-Checklist (MIT).</p>
  </>;
}

// ---------------------------------------------------------------- achievements
export function Achievements() {
  const p = useStore(activeProfile);
  const toggle = useStore(s => s.toggle);
  const rows = achievements.map(a => {
    if (a.bosses?.length) { const done = a.bosses.every(id => p.bosses[id] === 'defeated'); return { a, done, auto: true, detail: a.bosses.map(id => bossById.get(id)?.name).join(', ') }; }
    if (a.items?.length) { const have = a.items.filter(id => p.items[id]).length; return { a, done: have === a.items.length, auto: true, detail: `${have} / ${a.items.length} items acquired`, missing: a.items.filter(id => !p.items[id]).map(id => itemById.get(id)?.name) }; }
    return { a, done: !!p.achievements[a.id], auto: false, detail: 'Confirm manually' };
  });
  const done = rows.filter(r => r.done).length;
  return <>
    <PageHead eyebrow="Collections · Trophies" title="Achievements" copy="Boss and legendary-item achievements update from your logged progress. Endings and other milestones are confirmed manually." />
    <Progress value={done} total={rows.length} label="Achievements" />
    <div className="item-grid">{rows.map(({ a, done, auto, detail, missing }) => (
      <article key={a.id} className={done ? 'acquired' : ''}>
        <div className="item-icon"><Trophy /></div>
        <div><small>{a.trophy} · {auto ? 'Tracked automatically' : 'Manual'}</small><h3>{a.name}</h3><p>{a.description}</p><p className="detail">{detail}</p>
          {missing && missing.length > 0 && missing.length <= 8 && <p className="detail">Missing: {missing.join(', ')}</p>}</div>
        {!auto && <button aria-pressed={done} onClick={() => toggle('achievements', a.id)}>{done ? <><Check /> Unlocked</> : <><Plus /> Mark unlocked</>}</button>}
      </article>
    ))}</div>
  </>;
}

// ---------------------------------------------------------------- world: graces, dungeons, NPCs
export function World() {
  const p = useStore(activeProfile);
  const toggle = useStore(s => s.toggle);
  const setMany = useStore(s => s.setMany);
  const [params, setParams] = useSearchParams();
  const tab = (['graces', 'dungeons', 'npcs'] as const).find(t => t === params.get('tab')) ?? 'graces';
  const q = params.get('q') ?? '';
  const [region, setRegion] = useState('all');
  const [game, setGame] = useState('all');
  const set = (k: string, v: string) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); setParams(n, { replace: true }); };
  const g = (dlc: boolean) => game === 'all' || (game === 'dlc') === dlc;
  const tabs = [['graces', 'Sites of Grace', graces.filter(x => p.graces[x.id]).length, graces.length], ['dungeons', 'Dungeons', dungeons.filter(x => p.dungeons[x.id]).length, dungeons.length], ['npcs', 'NPCs', null, npcs.length]] as const;
  const regionList = tab === 'graces' ? graceRegions : tab === 'dungeons' ? sortRegions(dungeons.map(d => d.region)) : sortRegions(npcs.map(n => n.region ?? 'Unknown location'));
  return <>
    <PageHead eyebrow="Journey · World" title="Graces, Dungeons & NPCs" copy="Sites of Grace and dungeons are grouped by region from game data. Mark them as you discover and clear them." />
    <div className="tabs" role="tablist">{tabs.map(([k, label, h, t]) => (
      <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'active' : ''} onClick={() => { setRegion('all'); setParams({ tab: k }, { replace: true }); }}>{label} <small>{h === null ? t : `${h}/${t}`}</small></button>
    ))}</div>
    <div className="toolbar">
      <label><Search /><input placeholder="Search by name" value={q} onChange={e => set('q', e.target.value)} /></label>
      <select aria-label="Region" value={region} onChange={e => setRegion(e.target.value)}><option value="all">All regions</option>{regionList.map(r => <option key={r}>{r}</option>)}</select>
      <select aria-label="Game" value={game} onChange={e => setGame(e.target.value)}><option value="all">Base game + DLC</option><option value="base">Base game</option><option value="dlc">Shadow of the Erdtree</option></select>
    </div>
    {tab === 'graces' && regionList.filter(r => region === 'all' || r === region).map(r => {
      const rows = graces.filter(x => x.region === r && g(x.dlc) && matches(q, x.name, x.area));
      if (!rows.length) return null;
      const areas = [...new Set(rows.map(x => x.area))];
      return <section className="region-block" key={r}>
        <h2 className="region-head"><span>{r}</span><small>{rows.filter(x => p.graces[x.id]).length} / {rows.length} discovered</small></h2>
        {areas.map(a => {
          const ar = rows.filter(x => x.area === a);
          const all = ar.every(x => p.graces[x.id]);
          return <div className="area-block" key={a}>
            <div className="area-head"><Flame /><b>{a}</b><button onClick={() => setMany('graces', ar.map(x => x.id), !all)}>{all ? 'Clear all' : 'Mark all'}</button></div>
            <div className="check-list">{ar.map(x => (
              <label key={x.id} className={p.graces[x.id] ? 'done' : ''}><input type="checkbox" checked={!!p.graces[x.id]} onChange={() => toggle('graces', x.id)} /><span><b>{x.name}</b></span>{x.dlc && <em className="dlc">DLC</em>}</label>
            ))}</div>
          </div>;
        })}
      </section>;
    })}
    {tab === 'dungeons' && regionList.filter(r => region === 'all' || r === region).map(r => {
      const rows = dungeons.filter(x => x.region === r && g(x.dlc) && matches(q, x.name, x.type));
      if (!rows.length) return null;
      return <section className="region-block" key={r}>
        <h2 className="region-head"><span>{r}</span><small>{rows.filter(x => p.dungeons[x.id]).length} / {rows.length} cleared</small></h2>
        <div className="check-list">{rows.map(x => {
          const bs = x.bosses.map(id => bossById.get(id)).filter(Boolean);
          const felled = bs.filter(b => p.bosses[b!.id] === 'defeated').length;
          return <label key={x.id} className={p.dungeons[x.id] ? 'done' : ''}>
            <input type="checkbox" checked={!!p.dungeons[x.id]} onChange={() => toggle('dungeons', x.id)} />
            <span><b>{x.name}</b><small>{x.type}{bs.length ? ` · bosses ${felled}/${bs.length} defeated: ${bs.map(b => b!.name).join(', ')}` : ''}</small></span>
            {x.dlc && <em className="dlc">DLC</em>}
          </label>;
        })}</div>
      </section>;
    })}
    {tab === 'npcs' && <NpcList q={q} region={region} game={game} regionList={regionList} />}
  </>;
}

function NpcList({ q, region, game, regionList }: { q: string; region: string; game: string; regionList: string[] }) {
  const rows = npcs.filter(n => (region === 'all' || (n.region ?? 'Unknown location') === region) && (game === 'all' || (game === 'dlc') === n.dlc) && matches(q, n.name, n.area));
  const { shown, more, showMore, showAll } = usePaged(rows, 80, q + region + game);
  return <>
    <p className="disclaimer">{rows.length} named characters from the Elden Ring Wiki NPC index (CC BY-SA). Locations are given where the wiki maps the character to a region. {regionList.length} groups.</p>
    <div className="check-list npc-list">{shown.map(n => (
      <a key={n.id} href={n.wiki} target="_blank" rel="noreferrer"><span><b>{n.name}</b><small>{[n.area, n.region].filter(Boolean).join(' · ') || 'Location not mapped'}</small></span>{n.dlc && <em className="dlc">DLC</em>}<ExternalLink /></a>
    ))}</div>
    <MoreButton more={more} showMore={showMore} showAll={showAll} />
  </>;
}


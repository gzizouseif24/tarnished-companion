import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, ExternalLink, Lightbulb } from 'lucide-react';
import { achievements, bossById, collectibles, dungeons, graces, hints, itemById, itemCategories, npcs, sortRegions } from '../data';
import { activeProfile, useStore } from '../store';
import type { ToggleKind } from '../store';
import { regionActivity } from './Journey';
import { GraceMap } from './GraceMap';
import { FilterBar, MoreButton, PageHead, Progress, Section, matches, useDlcFilter, usePaged } from '../ui';

/** A tappable checklist row, optionally with a two-step hint (area first, then the full answer). */
function CheckRow({ done, onToggle, title, sub, label, hintId }: { done: boolean; onToggle: () => void; title: string; sub?: string; label: string; hintId?: string }) {
  const [step, setStep] = useState(0);
  const hint = hintId ? hints[hintId] : undefined;
  const next = () => setStep(s => (s === 0 && !hint?.area ? 2 : (s + 1) % 3));
  return <div className={`row ${done ? 'defeated' : ''} ${hint ? 'has-hint' : ''}`}>
    <button className="tick" aria-pressed={done} aria-label={label} onClick={onToggle}><Check /></button>
    <button className="row-main" onClick={onToggle} tabIndex={-1}><b>{title}</b>{sub && <small>{sub}</small>}</button>
    {hint && <button className={`hint-btn ${step ? 'on' : ''}`} onClick={next} aria-expanded={step > 0}
      aria-label={step === 0 ? `Hint for ${title}` : step === 1 ? `Reveal exactly where ${title} is` : `Hide hint for ${title}`}><Lightbulb /></button>}
    {hint && step > 0 && <div className="row-detail hint-detail">
      {step === 1 && hint.area && <><p><b>Area:</b> {hint.area}</p><button className="link-btn" onClick={() => setStep(2)}>Show exactly where</button></>}
      {step === 2 && <>{hint.text.split('\n').map((l, i) => <p key={i}>{l}</p>)}
        <a href={hint.wiki} target="_blank" rel="noreferrer">Wiki page <ExternalLink /></a></>}
    </div>}
  </div>;
}

const collectibleKinds = [...new Set(collectibles.map(c => c.kind))];
const GROUPS: [string, string[]][] = [
  ['Equipment', ['weapons', 'armor', 'talismans', 'ashes', 'spirit']],
  ['Magic & tears', ['spells', 'tears']],
  ['Key items', ['key', 'cookbooks', 'bells', 'whetblades', 'gestures']],
];

// ---------------------------------------------------------------- items (equipment, key items, collectibles)
export function Items() {
  const [params, setParams] = useSearchParams();
  const cat = params.get('cat') ?? 'weapons';
  const q = params.get('q') ?? '';
  const setQ = (v: string) => { const n = new URLSearchParams(params); if (v) n.set('q', v); else n.delete('q'); setParams(n, { replace: true }); };
  const picker = <select aria-label="Category" value={cat} onChange={e => setParams({ cat: e.target.value }, { replace: true })}>
    {GROUPS.map(([g, keys]) => <optgroup key={g} label={g}>{keys.map(k => <option key={k} value={k}>{itemCategories.find(c => c.key === k)!.label}</option>)}</optgroup>)}
    <optgroup label="Collectibles">{collectibleKinds.map(k => <option key={k} value={k}>{k}</option>)}</optgroup>
  </select>;
  return collectibleKinds.includes(cat)
    ? <CollectibleList kind={cat} q={q} setQ={setQ} picker={picker} />
    : <ItemList cat={cat} q={q} setQ={setQ} picker={picker} />;
}

function ItemList({ cat, q, setQ, picker }: { cat: string; q: string; setQ: (v: string) => void; picker: React.ReactNode }) {
  const p = useStore(activeProfile);
  const toggle = useStore(s => s.toggle);
  const keep = useDlcFilter();
  const tab = itemCategories.find(c => c.key === cat) ?? itemCategories[0];
  const [sub, setSub] = useState('all');
  const [state, setState] = useState('all');
  const pool = tab.items.filter(keep);
  const subs = useMemo(() => [...new Set(pool.map(i => i.subcategory).filter(Boolean) as string[])].sort(), [pool]);
  const sets = useMemo(() => [...new Set(pool.map(i => i.set).filter(Boolean) as string[])].sort(), [pool]);
  const rows = pool.filter(i => (sub === 'all' || i.subcategory === sub || i.set === sub)
    && (state === 'all' || (state === 'hint' ? !!hints[i.id] : (state === 'have') === !!p.items[i.id])) && matches(q, i.name, i.subcategory, i.set));
  const { shown, more, showMore, showAll } = usePaged(rows, 80, tab.key + q + sub + state);
  return <>
    <PageHead title="Items" />
    <FilterBar q={q} onQ={setQ} placeholder={`Search ${tab.label.toLowerCase()}`} primary={picker} active={[sub, state].filter(x => x !== 'all').length}>
      {(subs.length > 1 || sets.length > 0) && <label>Type<select value={sub} onChange={e => setSub(e.target.value)}>
        <option value="all">All</option>
        {subs.length > 1 && <optgroup label="Type">{subs.map(s => <option key={s}>{s}</option>)}</optgroup>}
        {sets.length > 0 && <optgroup label="Armor set">{sets.map(s => <option key={s}>{s}</option>)}</optgroup>}
      </select></label>}
      <label>Show<select value={state} onChange={e => setState(e.target.value)}><option value="all">Everything</option><option value="have">Acquired</option><option value="missing">Missing</option>{pool.some(i => hints[i.id]) && <option value="hint">With hints</option>}</select></label>
    </FilterBar>
    <Progress label={tab.label} value={pool.filter(i => p.items[i.id]).length} total={pool.length} />
    {rows.length === 0 && <p className="empty">No item matches.</p>}
    <div className="rows grid-rows">{shown.map(i => (
      <CheckRow key={i.id} done={!!p.items[i.id]} onToggle={() => toggle('items', i.id)} label={`${i.name}: ${p.items[i.id] ? 'acquired' : 'not acquired'}`}
        title={i.name} hintId={hints[i.id] ? i.id : undefined}
        sub={[i.set ?? i.subcategory, hints[i.id]?.group && hints[i.id].group !== 'Key item' ? 'Legendary' : '', i.altered ? 'Altered' : '', i.dlc ? 'DLC' : ''].filter(Boolean).join(' · ')} />
    ))}</div>
    <MoreButton more={more} showMore={showMore} showAll={showAll} />
  </>;
}

function CollectibleList({ kind, q, setQ, picker }: { kind: string; q: string; setQ: (v: string) => void; picker: React.ReactNode }) {
  const p = useStore(activeProfile);
  const toggle = useStore(s => s.toggle);
  const keep = useDlcFilter();
  const list = collectibles.filter(c => c.kind === kind && keep(c));
  const rows = list.filter(c => matches(q, c.where, c.region, c.name));
  const qty = (l: typeof list) => l.reduce((n, c) => n + c.quantity, 0);
  return <>
    <PageHead title="Items" />
    <FilterBar q={q} onQ={setQ} placeholder="Search locations" primary={picker} />
    <Progress label={kind} value={qty(list.filter(c => p.collectibles[c.id]))} total={qty(list)} />
    {list.length === 0 && <p className="empty">Only found in Shadow of the Erdtree. Turn on DLC content in Settings.</p>}
    {sortRegions(rows.map(c => c.region ?? 'Other')).map((r, i) => {
      const rr = rows.filter(c => (c.region ?? 'Other') === r);
      return <Section key={r + kind + !!q} title={r} done={qty(rr.filter(c => p.collectibles[c.id]))} total={qty(rr)} defaultOpen={!!q || i === 0}>
        <div className="rows">{rr.map(c => (
          <CheckRow key={c.id} done={!!p.collectibles[c.id]} onToggle={() => toggle('collectibles', c.id)} label={`${c.name}, ${c.where || r}`}
            title={`${c.name}${c.quantity > 1 ? ` ×${c.quantity}` : ''}`} sub={c.where} />
        ))}</div>
      </Section>;
    })}
  </>;
}

// ---------------------------------------------------------------- achievements
export function Achievements() {
  const p = useStore(activeProfile);
  const toggle = useStore(s => s.toggle);
  const rows = achievements.map(a => {
    if (a.bosses?.length) return { a, done: a.bosses.every(id => p.bosses[id] === 'defeated'), auto: true, sub: `Defeat ${a.bosses.map(id => bossById.get(id)?.name).join(', ')}` };
    if (a.items?.length) {
      const missing = a.items.filter(id => !p.items[id]).map(id => itemById.get(id)?.name);
      return { a, done: missing.length === 0, auto: true, sub: missing.length ? `${a.items.length - missing.length}/${a.items.length} · missing ${missing.slice(0, 4).join(', ')}${missing.length > 4 ? '…' : ''}` : 'All acquired' };
    }
    return { a, done: !!p.achievements[a.id], auto: false, sub: a.description };
  });
  return <>
    <PageHead title="Achievements" actions={<span className="head-count">{rows.filter(r => r.done).length}/{rows.length} unlocked</span>} />
    <p className="hint">Boss and item achievements tick themselves from your progress. Tick the others yourself.</p>
    <div className="rows">{rows.map(({ a, done, auto, sub }) => auto
      ? <div key={a.id} className={`row ${done ? 'defeated' : ''}`}><span className="tick static" aria-hidden><Check /></span><div className="row-main"><b>{a.name}</b><small>{sub}</small></div></div>
      : <CheckRow key={a.id} done={done} onToggle={() => toggle('achievements', a.id)} label={`${a.name}: ${done ? 'unlocked' : 'locked'}`} title={a.name} sub={sub} />)}</div>
  </>;
}

// ---------------------------------------------------------------- places: graces, dungeons, NPCs
const TABS = [['graces', 'Sites of Grace'], ['dungeons', 'Dungeons'], ['npcs', 'NPCs']] as const;

export function Places() {
  const p = useStore(activeProfile);
  const toggle = useStore(s => s.toggle);
  const setMany = useStore(s => s.setMany);
  const keep = useDlcFilter();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find(([t]) => t === params.get('tab'))?.[0] ?? 'graces';
  const q = params.get('q') ?? '';
  const setQ = (v: string) => { const n = new URLSearchParams(params); if (v) n.set('q', v); else n.delete('q'); setParams(n, { replace: true }); };
  const tabs = <div className="segmented" role="tablist">{TABS.map(([k, label]) => (
    <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'active' : ''} onClick={() => setParams({ tab: k }, { replace: true })}>{label}</button>
  ))}</div>;
  const kindOf: ToggleKind = tab === 'graces' ? 'graces' : 'dungeons';
  const current = regionActivity(p)[0]?.region ?? 'Limgrave';
  const view = params.get('view') === 'list' || tab !== 'graces' ? 'list' : 'map';
  const setView = (v: string) => { const n = new URLSearchParams(params); if (v === 'list') n.set('view', 'list'); else n.delete('view'); setParams(n, { replace: true }); };
  const recs = tab === 'graces' ? graces.filter(keep).filter(g => matches(q, g.name, g.area)) : dungeons.filter(keep).filter(d => matches(q, d.name, d.type));
  return <>
    <PageHead title="Places" />
    {tabs}
    <FilterBar q={q} onQ={setQ} placeholder={`Search ${TABS.find(([k]) => k === tab)![1].toLowerCase()}`}
      primary={tab === 'graces' ? <div className="segmented compact" role="tablist" aria-label="View">
        {(['map', 'list'] as const).map(v => <button key={v} role="tab" aria-selected={view === v} className={view === v ? 'active' : ''} onClick={() => setView(v)}>{v === 'map' ? 'Map' : 'List'}</button>)}
      </div> : undefined} />
    {tab === 'graces' && view === 'map' ? <GraceMap q={q} /> : tab === 'npcs' ? <NpcList q={q} /> : <>
      {recs.length === 0 && <p className="empty">Nothing matches.</p>}
      {sortRegions(recs.map(r => r.region)).map(r => {
        const rr = recs.filter(x => x.region === r);
        const isDone = (id: string) => !!p[kindOf][id];
        return <Section key={r + tab + !!q} title={r} done={rr.filter(x => isDone(x.id)).length} total={rr.length} defaultOpen={!!q || r === current}>
          {tab === 'graces' && <button className="link-btn" onClick={() => setMany('graces', rr.map(x => x.id), !rr.every(x => isDone(x.id)))}>{rr.every(x => isDone(x.id)) ? 'Clear all in region' : 'Mark all in region'}</button>}
          <div className="rows grid-rows">{rr.map(x => {
            const sub = 'area' in x && tab === 'graces' ? x.area : 'type' in x ? (() => {
              const bs = x.bosses.map(id => bossById.get(id)!).filter(Boolean);
              return [x.type, bs.length ? `${bs.filter(b => p.bosses[b.id] === 'defeated').length}/${bs.length} bosses` : ''].filter(Boolean).join(' · ');
            })() : '';
            return <CheckRow key={x.id} done={isDone(x.id)} onToggle={() => toggle(kindOf, x.id)} label={`${x.name}: ${isDone(x.id) ? 'done' : 'not done'}`} title={x.name} sub={`${sub}${x.dlc ? ' · DLC' : ''}`} />;
          })}</div>
        </Section>;
      })}
    </>}
  </>;
}

function NpcList({ q }: { q: string }) {
  const keep = useDlcFilter();
  const rows = npcs.filter(keep).filter(n => matches(q, n.name, n.area, n.region));
  const { shown, more, showMore, showAll } = usePaged(rows, 80, q);
  return <>
    <div className="rows grid-rows">{shown.map(n => (
      <a className="row link-row" key={n.id} href={n.wiki} target="_blank" rel="noreferrer">
        <span className="row-main"><b>{n.name}</b><small>{[n.area, n.region].filter(Boolean).join(' · ') || 'Location not listed'}{n.dlc ? ' · DLC' : ''}</small></span><ExternalLink />
      </a>
    ))}</div>
    <MoreButton more={more} showMore={showMore} showAll={showAll} />
  </>;
}

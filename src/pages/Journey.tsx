import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, ChevronDown, ExternalLink } from 'lucide-react';
import { bossRegions, bosses, graces, items, quests, regionRank, sortRegions } from '../data';
import { activeProfile, useStore } from '../store';
import type { Boss, BossStatus, Profile, Quest, QuestStatus } from '../types';
import { FilterBar, MoreButton, PageHead, Progress, Section, fmt, matches, useDlcFilter, usePaged } from '../ui';

// ---------------------------------------------------------------- guidance
type Objective = { title: string; body: string; reason: string; path: string };

/** Transparent rule-based suggestion; the rule used is stated in `reason`. */
export function nextObjective(p: Profile, keep: (r: { dlc: boolean }) => boolean = () => true): Objective {
  const active = quests.find(q => keep(q) && p.quests[q.id]?.status === 'in-progress');
  if (active) {
    const step = active.steps.find(s => !p.quests[active.id]?.steps[s.id]);
    if (step) return { title: active.name, body: step.text, reason: 'Next step of a quest you are following', path: `/quests?q=${encodeURIComponent(active.name)}` };
  }
  const region = regionActivity(p)[0]?.region ?? 'Limgrave';
  const target = bosses.filter(b => keep(b) && b.region === region).find(b => !['defeated', 'skipped'].includes(p.bosses[b.id] ?? 'unseen'));
  if (target) return { title: target.name, body: `${target.location} · ${target.region}`, reason: `Unfinished boss in ${region}, where you have made the most progress`, path: `/bosses?q=${encodeURIComponent(target.name)}` };
  return { title: `${region} is complete`, body: 'Every boss here is defeated or skipped.', reason: 'Pick a new region on the Bosses page', path: '/bosses' };
}

/** Regions ranked by logged progress (defeated/encountered bosses + discovered graces). */
export function regionActivity(p: Profile) {
  const score = new Map<string, number>();
  for (const b of bosses) if (p.bosses[b.id] === 'defeated' || p.bosses[b.id] === 'encountered') score.set(b.region, (score.get(b.region) ?? 0) + 1);
  for (const g of graces) if (p.graces[g.id]) score.set(g.region, (score.get(g.region) ?? 0) + 1);
  return [...score].map(([region, n]) => ({ region, n })).sort((a, b) => b.n - a.n || regionRank(a.region) - regionRank(b.region));
}

export function Dashboard() {
  const p = useStore(activeProfile);
  const keep = useDlcFilter();
  const navigate = useNavigate();
  const B = bosses.filter(keep), I = items.filter(keep), G = graces.filter(keep), Q = quests.filter(keep);
  const obj = nextObjective(p, keep);
  const activeQ = Q.filter(q => p.quests[q.id]?.status === 'in-progress');
  const stats = [
    ['/bosses', 'Bosses', B.filter(b => p.bosses[b.id] === 'defeated').length, B.length],
    ['/items', 'Items', I.filter(i => p.items[i.id]).length, I.length],
    ['/places', 'Graces', G.filter(g => p.graces[g.id]).length, G.length],
    ['/quests', 'Quests done', Q.filter(q => p.quests[q.id]?.status === 'completed').length, Q.length],
  ] as const;
  return <>
    <PageHead title={`Welcome back, ${p.character.split(',')[0]}`} />
    <button className="objective" onClick={() => navigate(obj.path)}>
      <small>Up next</small><b>{obj.title}</b><span>{obj.body}</span><em>{obj.reason} →</em>
    </button>
    <div className="stats">{stats.map(([to, label, v, t]) => (
      <Link key={to} to={to} className="stat-tile"><b>{fmt(v)}</b><span>{label}</span><small>of {fmt(t)}</small></Link>
    ))}</div>
    <div className="two-col">
      <section className="card">
        <h2>Regions</h2>
        {sortRegions(B.map(b => b.region)).map(r => {
          const rb = B.filter(b => b.region === r), rg = G.filter(g => g.region === r);
          return <Progress key={r} label={r} value={rb.filter(b => p.bosses[b.id] === 'defeated').length + rg.filter(g => p.graces[g.id]).length} total={rb.length + rg.length} />;
        })}
        <p className="hint">Bosses defeated plus graces found.</p>
      </section>
      <section className="card">
        <h2>Following</h2>
        {activeQ.length ? activeQ.map(q => (
          <Link className="mini-row" key={q.id} to={`/quests?q=${encodeURIComponent(q.name)}`}>
            <b>{q.name}</b><small>{q.steps.filter(s => p.quests[q.id].steps[s.id]).length}/{q.steps.length}</small>
          </Link>
        )) : <p className="hint">No quests in progress. Set a quest to “In progress” to follow it here.</p>}
      </section>
    </div>
  </>;
}

// ---------------------------------------------------------------- bosses
const STATUS: [BossStatus, string][] = [['unseen', 'Not met'], ['encountered', 'Encountered'], ['defeated', 'Defeated'], ['skipped', 'Skipped']];

export function Bosses() {
  const p = useStore(activeProfile);
  const update = useStore(s => s.updateBoss);
  const keep = useDlcFilter();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const [region, setRegion] = useState('all');
  const [site, setSite] = useState('all');
  const [status, setStatus] = useState('all');
  const [tag, setTag] = useState('all');
  const pool = bosses.filter(keep);
  const sites = [...new Set(pool.map(b => b.site))].sort();
  const shown = pool.filter(b => (region === 'all' || b.region === region) && (site === 'all' || b.site === site)
    && (status === 'all' || (p.bosses[b.id] ?? 'unseen') === status)
    && (tag === 'all' || !!b[tag as 'remembrance' | 'shardbearer' | 'achievement']) && matches(q, b.name, b.location, b.area, ...(b.drops ?? [])));
  const filtering = !!q || region !== 'all' || site !== 'all' || status !== 'all' || tag !== 'all';
  const current = regionActivity(p)[0]?.region ?? bossRegions[0];
  const defeated = pool.filter(b => p.bosses[b.id] === 'defeated').length;
  return <>
    <PageHead title="Bosses" actions={<span className="head-count">{defeated}/{pool.length} defeated</span>} />
    <FilterBar q={q} onQ={v => setParams(v ? { q: v } : {}, { replace: true })} placeholder="Search bosses, places, drops"
      active={[site, status, tag].filter(x => x !== 'all').length}
      primary={<select aria-label="Region" value={region} onChange={e => setRegion(e.target.value)}><option value="all">All regions</option>{sortRegions(pool.map(b => b.region)).map(r => <option key={r}>{r}</option>)}</select>}>
      <label>Status<select value={status} onChange={e => setStatus(e.target.value)}><option value="all">Any</option>{STATUS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>Type<select value={tag} onChange={e => setTag(e.target.value)}><option value="all">All bosses</option><option value="remembrance">Remembrance</option><option value="shardbearer">Shardbearers</option><option value="achievement">Achievement bosses</option></select></label>
      <label>Site<select value={site} onChange={e => setSite(e.target.value)}><option value="all">Any site</option>{sites.map(s => <option key={s}>{s}</option>)}</select></label>
    </FilterBar>
    {shown.length === 0 && <p className="empty">No boss matches. Try clearing the filters.</p>}
    {sortRegions(shown.map(b => b.region)).map(r => {
      const list = shown.filter(b => b.region === r);
      return <Section key={r + filtering} title={r} done={list.filter(b => p.bosses[b.id] === 'defeated').length} total={list.length} defaultOpen={filtering || r === current}>
        <BossRows list={list} p={p} update={update} />
      </Section>;
    })}
  </>;
}

function BossRows({ list, p, update }: { list: Boss[]; p: Profile; update: (id: string, s: BossStatus) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const { shown, more, showMore, showAll } = usePaged(list, 50, String(list.length));
  return <div className="rows">
    {shown.map(b => {
      const st = p.bosses[b.id] ?? 'unseen';
      const extra = [...(b.drops ?? []), b.runes ? `${fmt(b.runes)} runes` : ''].filter(Boolean).join(' · ');
      return <div key={b.id} className={`row ${st}`}>
        <button className="tick" aria-pressed={st === 'defeated'} aria-label={`Mark ${b.name} (${b.location}) ${st === 'defeated' ? 'not defeated' : 'defeated'}`}
          onClick={() => update(b.id, st === 'defeated' ? 'unseen' : 'defeated')}><Check /></button>
        <button className="row-main" aria-expanded={open === b.id} onClick={() => setOpen(open === b.id ? null : b.id)}>
          <b>{b.name}</b><small>{b.location}{b.dlc ? ' · DLC' : ''}</small>
        </button>
        <select className="mini-select" aria-label={`${b.name} status`} value={st} onChange={e => update(b.id, e.target.value as BossStatus)}>
          {STATUS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        {open === b.id && <div className="row-detail">
          <p>{[b.site, b.area !== b.location ? b.area : '', b.remembrance ? 'Remembrance' : '', b.shardbearer ? 'Shardbearer' : ''].filter(Boolean).join(' · ')}</p>
          {extra && <p>Rewards: {extra}</p>}
          {b.wiki?.[0] && <a href={b.wiki[0]} target="_blank" rel="noreferrer">Open wiki page <ExternalLink /></a>}
        </div>}
      </div>;
    })}
    <MoreButton more={more} showMore={showMore} showAll={showAll} />
  </div>;
}

// ---------------------------------------------------------------- quests
const QSTATUS: [QuestStatus, string][] = [['not-started', 'Not started'], ['available', 'Available'], ['in-progress', 'In progress'], ['blocked', 'Blocked'], ['completed', 'Completed'], ['failed', 'Failed'], ['skipped', 'Skipped']];

export function Quests() {
  const p = useStore(activeProfile);
  const keep = useDlcFilter();
  const spoilers = useStore(s => s.spoilers);
  const setSpoilers = useStore(s => s.setSpoilers);
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const [status, setStatus] = useState('all');
  const [kind, setKind] = useState('all');
  const pool = quests.filter(keep);
  const shown = pool.filter(x => (kind === 'all' || x.kind === kind) && (status === 'all' || (p.quests[x.id]?.status ?? 'not-started') === status) && matches(q, x.name))
    .sort((a, b) => rank(p, a) - rank(p, b));
  return <>
    <PageHead title="Quests" actions={<span className="head-count">{pool.filter(x => p.quests[x.id]?.status === 'completed').length}/{pool.length} completed</span>} />
    <FilterBar q={q} onQ={v => setParams(v ? { q: v } : {}, { replace: true })} placeholder="Search quests" active={[status, kind].filter(x => x !== 'all').length + (spoilers !== 'hints' ? 1 : 0)}
      primary={<select aria-label="Status" value={status} onChange={e => setStatus(e.target.value)}><option value="all">Any status</option>{QSTATUS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}>
      <label>Show<select value={kind} onChange={e => setKind(e.target.value)}><option value="all">Questlines & endings</option><option>NPC questline</option><option>Ending</option></select></label>
      <label>Spoilers<select value={spoilers} onChange={e => setSpoilers(e.target.value as typeof spoilers)}><option value="none">Hide unstarted quests</option><option value="hints">Show next step only</option><option value="full">Show all steps</option></select></label>
    </FilterBar>
    {shown.length === 0 && <p className="empty">No quest matches.</p>}
    <div className="rows quest-rows">{shown.map(x => <QuestCard key={x.id} quest={x} p={p} spoilers={spoilers} startOpen={!!q && shown.length === 1} />)}</div>
  </>;
}
const rank = (p: Profile, q: Quest) => ({ 'in-progress': 0, available: 1, blocked: 2, 'not-started': 3, completed: 4, failed: 5, skipped: 6 })[p.quests[q.id]?.status ?? 'not-started'];

function QuestCard({ quest: x, p, spoilers, startOpen }: { quest: Quest; p: Profile; spoilers: string; startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const updateQuest = useStore(s => s.updateQuest);
  const toggle = useStore(s => s.toggleQuestStep);
  const st = p.quests[x.id] ?? { status: 'not-started' as QuestStatus, steps: {} };
  const done = x.steps.filter(s => st.steps[s.id]).length;
  const sealed = spoilers === 'none' && st.status === 'not-started';
  const nextIdx = x.steps.findIndex(s => !st.steps[s.id]);
  const visible = spoilers === 'full' ? x.steps : x.steps.filter((s, i) => st.steps[s.id] || i === nextIdx);
  const hidden = x.steps.length - visible.length;
  return <div className={`quest ${st.status} ${open ? 'open' : ''}`}>
    <button className="quest-head" aria-expanded={open} onClick={() => setOpen(!open)}>
      <span><b>{sealed ? 'Unknown quest' : x.name}</b><small>{QSTATUS.find(([k]) => k === st.status)![1]}{x.kind === 'Ending' ? ' · Ending' : ''}{x.dlc ? ' · DLC' : ''}</small></span>
      <span className="section-count">{done}/{x.steps.length}</span><ChevronDown className="chev" />
    </button>
    {open && <div className="quest-body">
      <label className="inline-field">Status<select value={st.status} onChange={e => updateQuest(x.id, e.target.value as QuestStatus)}>{QSTATUS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      {sealed ? <p className="hint">Start this quest to reveal its steps, or change spoilers in Filters.</p> : <ol className="steps">
        {visible.map(s => {
          const i = x.steps.indexOf(s);
          return <li key={s.id}><label className={st.steps[s.id] ? 'done' : ''}>
            <input type="checkbox" checked={!!st.steps[s.id]} onChange={() => toggle(x.id, s.id, x.steps.map(y => y.id))} />
            <span><i>{i + 1}</i>{s.text}</span>
          </label></li>;
        })}
        {hidden > 0 && <li className="hint">{hidden} later step{hidden > 1 ? 's' : ''} hidden. Tick the current step to reveal the next.</li>}
      </ol>}
    </div>}
  </div>;
}

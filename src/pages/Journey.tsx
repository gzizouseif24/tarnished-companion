import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, Check, CircleDot, Crown, ExternalLink, Feather, Flame, Plus, Search, Skull, Sparkles, Swords } from 'lucide-react';
import { bossRegions, bosses, graces, items, quests, regionRank, sortRegions } from '../data';
import { activeProfile, useStore } from '../store';
import type { Boss, BossStatus, Profile, QuestStatus } from '../types';
import { MoreButton, PageHead, Progress, fmt, matches, usePaged } from '../ui';

// ---------------------------------------------------------------- guidance
type Objective = { title: string; body: string; reason: string; path: string; cta: string };

/** Transparent rule-based suggestion; every rule is stated in the `reason` shown to the player. */
export function nextObjective(p: Profile): Objective {
  const active = quests.find(q => p.quests[q.id]?.status === 'in-progress');
  if (active) {
    const step = active.steps.find(s => !p.quests[active.id]?.steps[s.id]);
    if (step) return { title: active.name, body: step.text, reason: 'Next unchecked step of an in-progress quest in your journal.', path: `/quests?q=${encodeURIComponent(active.name)}`, cta: 'Open quest' };
  }
  const activity = regionActivity(p);
  const region = activity[0]?.region ?? 'Limgrave';
  const target = bosses.filter(b => b.region === region && !b.dlc).concat(bosses.filter(b => b.region === region))
    .find(b => !['defeated', 'skipped'].includes(p.bosses[b.id] ?? 'unseen'));
  if (target) return {
    title: target.name, body: `${target.location}, ${target.area}. ${p.bosses[target.id] === 'encountered' ? 'You have encountered this boss but not felled it.' : 'Not yet defeated.'}`,
    reason: activity.length ? `Unfinished encounter in ${region}, the region where you have logged the most progress.` : 'No progress logged yet, so this starts with the first region.',
    path: `/bosses?q=${encodeURIComponent(target.name)}`, cta: 'View encounter',
  };
  return { title: 'Region complete', body: `Every encounter in ${region} is logged.`, reason: 'All bosses in your most active region are defeated or skipped.', path: '/bosses', cta: 'Choose a new region' };
}

/** Regions ranked by the amount of logged progress (defeated bosses + discovered graces). */
export function regionActivity(p: Profile) {
  const score = new Map<string, number>();
  for (const b of bosses) if (p.bosses[b.id] === 'defeated' || p.bosses[b.id] === 'encountered') score.set(b.region, (score.get(b.region) ?? 0) + 1);
  for (const g of graces) if (p.graces[g.id]) score.set(g.region, (score.get(g.region) ?? 0) + 1);
  return [...score].map(([region, n]) => ({ region, n })).sort((a, b) => b.n - a.n || regionRank(a.region) - regionRank(b.region));
}

export function Dashboard() {
  const p = useStore(activeProfile);
  const navigate = useNavigate();
  const defeated = bosses.filter(b => p.bosses[b.id] === 'defeated').length;
  const acquired = items.filter(i => p.items[i.id]).length;
  const found = graces.filter(g => p.graces[g.id]).length;
  const activeQ = quests.filter(q => p.quests[q.id]?.status === 'in-progress');
  const obj = nextObjective(p);
  const activity = regionActivity(p);
  const regions = sortRegions([...activity.map(a => a.region), ...bossRegions]).slice(0, activity.length > 6 ? activity.length : 6);
  return <>
    <PageHead eyebrow={`Journey ${p.journey} · ${p.className}`} title={`Rise, ${p.character.split(',')[0]}.`} copy="Your path through the Lands Between and the Realm of Shadow, kept on this device."
      actions={<button className="gold-btn" onClick={() => navigate('/bosses')}><Plus /> Log progress</button>} />
    <section className="hero-grid">
      <div className="hero-card">
        <div className="rune-ring"><span>{p.level}</span><small>LEVEL</small></div>
        <div className="hero-copy">
          <small>THE TARNISHED</small><h2>{p.character}</h2><p>{p.className} · Journey {p.journey}</p>
          {activity[0] && <div className="region-tag"><Flame /> Most progress logged in {activity[0].region}</div>}
        </div>
      </div>
      <div className="objective-card">
        <span className="card-label">Guidance of grace</span><h3>{obj.title}</h3><p>{obj.body}</p>
        <div className="reason"><Sparkles /> {obj.reason}</div>
        <button onClick={() => navigate(obj.path)}>{obj.cta}</button>
      </div>
    </section>
    <section className="metric-grid">
      <button onClick={() => navigate('/bosses')}><Skull /><div><strong>{defeated}</strong><small>Bosses defeated</small></div><span>of {fmt(bosses.length)} encounters</span></button>
      <button onClick={() => navigate('/collections')}><Swords /><div><strong>{fmt(acquired)}</strong><small>Items acquired</small></div><span>of {fmt(items.length)} tracked items</span></button>
      <button onClick={() => navigate('/world')}><Flame /><div><strong>{found}</strong><small>Sites of Grace</small></div><span>of {graces.length} discovered</span></button>
      <button onClick={() => navigate('/quests')}><BookOpen /><div><strong>{activeQ.length}</strong><small>Active quests</small></div><span>{quests.length} questlines and endings</span></button>
    </section>
    <div className="dashboard-cols">
      <section className="panel">
        <div className="panel-title"><div><small>REGIONAL PROGRESS</small><h2>The road ahead</h2></div><button onClick={() => navigate('/world')}>All regions</button></div>
        {regions.map(r => {
          const rb = bosses.filter(b => b.region === r); const rg = graces.filter(g => g.region === r);
          const d = rb.filter(b => p.bosses[b.id] === 'defeated').length; const g = rg.filter(x => p.graces[x.id]).length;
          return <Progress key={r} value={d + g} total={rb.length + rg.length} label={r} note={`${d}/${rb.length} bosses · ${g}/${rg.length} graces`} />;
        })}
      </section>
      <section className="panel">
        <div className="panel-title"><div><small>ACTIVE THREADS</small><h2>Quest journal</h2></div><button onClick={() => navigate('/quests')}>All quests</button></div>
        {activeQ.length ? activeQ.slice(0, 6).map(q => (
          <div className="quest-mini" key={q.id}><div className="portrait"><Feather /></div>
            <div><b>{q.name}</b><span>{q.kind}{q.dlc ? ' · Shadow of the Erdtree' : ''}</span><small>{q.steps.filter(s => p.quests[q.id].steps[s.id]).length} of {q.steps.length} steps</small></div></div>
        )) : <p className="disclaimer">No quest marked in progress yet.</p>}
        {p.notes && <div className="note"><b>Personal note</b><p>{p.notes}</p></div>}
      </section>
    </div>
  </>;
}

// ---------------------------------------------------------------- bosses
const STATUS_LABEL: Record<BossStatus, string> = { unseen: 'Not encountered', encountered: 'Encountered', defeated: 'Defeated', skipped: 'Skipped' };

export function Bosses() {
  const p = useStore(activeProfile);
  const update = useStore(s => s.updateBoss);
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const [region, setRegion] = useState('all');
  const [site, setSite] = useState('all');
  const [game, setGame] = useState('all');
  const [status, setStatus] = useState('all');
  const [tag, setTag] = useState('all');
  const sites = useMemo(() => [...new Set(bosses.map(b => b.site))].sort(), []);
  const shown = bosses.filter(b => (region === 'all' || b.region === region) && (site === 'all' || b.site === site)
    && (game === 'all' || (game === 'dlc') === b.dlc) && (status === 'all' || (p.bosses[b.id] ?? 'unseen') === status)
    && (tag === 'all' || !!b[tag as 'remembrance' | 'shardbearer' | 'achievement']) && matches(q, b.name, b.location, b.area, ...(b.drops ?? [])));
  const grouped = sortRegions(shown.map(b => b.region)).map(r => [r, shown.filter(b => b.region === r)] as const);
  const count = (s: BossStatus) => bosses.filter(b => (p.bosses[b.id] ?? 'unseen') === s).length;
  return <>
    <PageHead eyebrow="Journey · Encounters" title="Boss Chronicle" copy={`${bosses.length} individual encounters. Repeated bosses at different locations are separate entries.`} />
    <div className="toolbar">
      <label><Search /><input placeholder="Search bosses, locations or drops" value={q} onChange={e => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })} /></label>
      <select aria-label="Region" value={region} onChange={e => setRegion(e.target.value)}><option value="all">All regions</option>{bossRegions.map(r => <option key={r}>{r}</option>)}</select>
      <select aria-label="Site type" value={site} onChange={e => setSite(e.target.value)}><option value="all">All site types</option>{sites.map(s => <option key={s}>{s}</option>)}</select>
      <select aria-label="Game" value={game} onChange={e => setGame(e.target.value)}><option value="all">Base game + DLC</option><option value="base">Base game</option><option value="dlc">Shadow of the Erdtree</option></select>
      <select aria-label="Status" value={status} onChange={e => setStatus(e.target.value)}><option value="all">Any status</option>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <select aria-label="Category" value={tag} onChange={e => setTag(e.target.value)}><option value="all">All bosses</option><option value="remembrance">Remembrance</option><option value="shardbearer">Shardbearers</option><option value="achievement">Achievement bosses</option></select>
    </div>
    <div className="summary-strip">
      <span><b>{count('defeated')}</b> defeated</span><span><b>{count('encountered')}</b> encountered</span>
      <span><b>{count('unseen')}</b> not encountered</span><span><b>{count('skipped')}</b> skipped</span><span><b>{shown.length}</b> shown</span>
    </div>
    {grouped.length === 0 && <p className="empty">No encounter matches these filters.</p>}
    {grouped.map(([r, list]) => <BossRegion key={r} region={r} list={list} p={p} update={update} />)}
  </>;
}

function BossRegion({ region, list, p, update }: { region: string; list: readonly Boss[]; p: Profile; update: (id: string, s: BossStatus) => void }) {
  const done = list.filter(b => p.bosses[b.id] === 'defeated').length;
  const { shown, more, showMore, showAll } = usePaged([...list], 40, region + list.length);
  return <section className="region-block">
    <h2 className="region-head"><span>{region}</span><small>{done} / {list.length} defeated</small></h2>
    <div className="boss-list">
      {shown.map(b => {
        const st = p.bosses[b.id] ?? 'unseen';
        return <article className={`boss ${st}`} key={b.id}>
          <div className="boss-art"><Skull />{b.dlc && <small>ERDTREE</small>}</div>
          <div className="boss-main">
            <div className="tags"><span>{b.site}</span><span>{b.area}</span>{b.remembrance && <span>Remembrance</span>}{b.shardbearer && <span>Shardbearer</span>}{!b.flag && <span title="No boss-defeat flag in the game registries">wiki-listed</span>}</div>
            <h2>{b.name}</h2><p>{b.location}{b.location !== b.area ? ` · ${b.area}` : ''}</p>
            {(b.drops?.length || b.runes) && <div className="reward"><Crown /> {[...(b.drops ?? []), b.runes ? `${fmt(b.runes)} runes` : ''].filter(Boolean).join(' · ')}</div>}
            {b.wiki?.[0] && <a className="source-link" href={b.wiki[0]} target="_blank" rel="noreferrer">Wiki <ExternalLink /></a>}
          </div>
          <div className="status-control"><small>ENCOUNTER STATUS</small>
            <select aria-label={`${b.name} (${b.location}) status`} value={st} onChange={e => update(b.id, e.target.value as BossStatus)}>
              {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            {st === 'defeated' && <span className="defeated-mark"><Check /> Felled</span>}
          </div>
        </article>;
      })}
    </div>
    <MoreButton more={more} showMore={showMore} showAll={showAll} />
  </section>;
}

// ---------------------------------------------------------------- quests
const QSTATUS: [QuestStatus, string][] = [['not-started', 'Not started'], ['available', 'Available'], ['in-progress', 'In progress'], ['blocked', 'Blocked'], ['completed', 'Completed'], ['failed', 'Failed'], ['skipped', 'Skipped']];

export function Quests() {
  const p = useStore(activeProfile);
  const updateQuest = useStore(s => s.updateQuest);
  const toggle = useStore(s => s.toggleQuestStep);
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const [spoiler, setSpoiler] = useState<'none' | 'hints' | 'full'>('hints');
  const [kind, setKind] = useState('all');
  const [game, setGame] = useState('all');
  const [status, setStatus] = useState('all');
  const shown = quests.filter(x => (kind === 'all' || x.kind === kind) && (game === 'all' || (game === 'dlc') === x.dlc)
    && (status === 'all' || (p.quests[x.id]?.status ?? 'not-started') === status) && matches(q, x.name));
  return <>
    <PageHead eyebrow="Journey · Guidance" title="Quest Journal" copy="Steps are manual and reversible. Outcomes are never inferred: mark failed or skipped questlines yourself."
      actions={<div className="spoiler"><span>Spoilers</span>{(['none', 'hints', 'full'] as const).map(x => <button key={x} className={spoiler === x ? 'active' : ''} onClick={() => setSpoiler(x)}>{x}</button>)}</div>} />
    <div className="toolbar">
      <label><Search /><input placeholder="Search questlines" value={q} onChange={e => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })} /></label>
      <select aria-label="Kind" value={kind} onChange={e => setKind(e.target.value)}><option value="all">Questlines & endings</option><option>NPC questline</option><option>Ending</option></select>
      <select aria-label="Game" value={game} onChange={e => setGame(e.target.value)}><option value="all">Base game + DLC</option><option value="base">Base game</option><option value="dlc">Shadow of the Erdtree</option></select>
      <select aria-label="Status" value={status} onChange={e => setStatus(e.target.value)}><option value="all">Any status</option>{QSTATUS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
    </div>
    {shown.length === 0 && <p className="empty">No questline matches these filters.</p>}
    <div className="quest-grid">{shown.map(x => {
      const st = p.quests[x.id] ?? { status: 'not-started' as QuestStatus, steps: {} };
      const lastDone = x.steps.reduce((last, s, i) => (st.steps[s.id] ? i : last), -1);
      const sealed = spoiler === 'none' && st.status === 'not-started';
      const done = x.steps.filter(s => st.steps[s.id]).length;
      return <article className="quest-card" key={x.id}>
        <div className="quest-top">
          <div><small>{x.dlc ? 'SHADOW OF THE ERDTREE' : x.kind.toUpperCase()}</small><h2>{sealed ? 'Unknown thread' : x.name}</h2><p>{done} of {x.steps.length} steps</p></div>
          <select aria-label={`${x.name} status`} value={st.status} onChange={e => updateQuest(x.id, e.target.value as QuestStatus)}>{QSTATUS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </div>
        {sealed ? <div className="sealed"><CircleDot /><p>Steps are sealed until you begin this quest.</p></div> :
          <div className="steps">{x.steps.map((s, i) => {
            const hidden = spoiler === 'hints' && i > lastDone + 1;
            return <label className={hidden ? 'hidden-step' : ''} key={s.id}>
              <input type="checkbox" checked={!!st.steps[s.id]} onChange={() => toggle(x.id, s.id, x.steps.map(y => y.id))} />
              <span><i>{st.steps[s.id] ? <Check /> : i + 1}</i>{hidden ? 'A later step remains veiled' : s.text}</span>
            </label>;
          })}</div>}
      </article>;
    })}</div>
    <p className="disclaimer">Quest steps: Gobluebro/Elden-Ring-Checklist (MIT). {quests.reduce((n, x) => n + x.steps.length, 0)} steps across {quests.length} questlines.</p>
  </>;
}


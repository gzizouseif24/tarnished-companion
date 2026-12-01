import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Archive, BookOpen, Check, CloudOff, Flame, Gem, LayoutDashboard, Map, Menu, Search, Settings, Shield, Skull, Swords, Trophy, X,
} from 'lucide-react';
import { bosses, collectibles, dungeons, graces, itemCategories, npcs, quests } from './data';
import { activeProfile, useStore } from './store';

export const fmt = (n: number) => new Intl.NumberFormat().format(n);
export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export const matches = (q: string, ...fields: (string | undefined)[]) => !q || fields.some(f => f && norm(f).includes(norm(q)));

const nav = [
  ['Journey', [['/', 'Overview', LayoutDashboard], ['/bosses', 'Bosses', Skull], ['/quests', 'Quest journal', BookOpen], ['/world', 'Graces, dungeons & NPCs', Flame], ['/map', 'World map', Map]]],
  ['Collections', [['/collections', 'Armory & items', Swords], ['/collectibles', 'Collectibles', Gem], ['/achievements', 'Achievements', Trophy], ['/character', 'Character', Shield]]],
  ['System', [['/profiles', 'Playthroughs', Archive], ['/settings', 'Data & settings', Settings]]],
] as const;

export function Progress({ value, total, label, note }: { value: number; total: number; label: string; note?: string }) {
  const pc = total ? Math.round((value / total) * 100) : 0;
  return (
    <div className="progress">
      <div className="progress-copy"><span>{label}</span><strong>{fmt(value)} / {fmt(total)}</strong></div>
      <div className="bar" role="progressbar" aria-valuenow={pc} aria-valuemin={0} aria-valuemax={100} aria-label={label}><i style={{ width: `${pc}%` }} /></div>
      <small>{note ?? `${pc}% complete`}</small>
    </div>
  );
}

export function PageHead({ eyebrow, title, copy, actions }: { eyebrow: string; title: string; copy?: string; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div><small className="eyebrow">{eyebrow}</small><h1>{title}</h1>{copy && <p>{copy}</p>}</div>
      {actions && <div className="head-actions">{actions}</div>}
    </div>
  );
}

/** Renders a long list in pages so thousands of records stay responsive; every record remains reachable. */
export function usePaged<T>(rows: T[], size = 60, resetKey = '') {
  const [n, setN] = useState(size);
  useEffect(() => setN(size), [resetKey, size]);
  return { shown: rows.slice(0, n), more: rows.length - n, showMore: () => setN(v => v + size * 2), showAll: () => setN(rows.length) };
}
export function MoreButton({ more, showMore, showAll }: { more: number; showMore: () => void; showAll: () => void }) {
  if (more <= 0) return null;
  return (
    <div className="more-row">
      <button onClick={showMore}>Show more</button>
      <button onClick={showAll}>Show all ({fmt(more)} more)</button>
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const [mobile, setMobile] = useState(false);
  const profile = useStore(activeProfile);
  const setSearchOpen = useStore(s => s.setSearchOpen);
  const toast = useStore(s => s.toast);
  const clearToast = useStore(s => s.clearToast);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearchOpen(true); }
      if (e.key === 'Escape') setSearchOpen(false);
    };
    addEventListener('keydown', h);
    return () => removeEventListener('keydown', h);
  }, [setSearchOpen]);
  useEffect(() => { if (!toast) return; const t = setTimeout(clearToast, 2400); return () => clearTimeout(t); }, [toast, clearToast]);
  return (
    <div className="shell">
      <aside className={mobile ? 'open' : ''}>
        <div className="brand">
          <span className="sigil">✦</span><div><b>Tarnished</b><small>Companion</small></div>
          <button className="mobile-close" onClick={() => setMobile(false)} aria-label="Close navigation"><X /></button>
        </div>
        {nav.map(([group, links]) => (
          <section className="navgroup" key={group}>
            <h4>{group}</h4>
            {links.map(([to, label, Icon]) => (
              <NavLink key={to} to={to} end={to === '/'} onClick={() => setMobile(false)}><Icon /><span>{label}</span></NavLink>
            ))}
          </section>
        ))}
        <div className="offline"><CloudOff /><span><b>Local-first</b><small>Saved on this device</small></span></div>
      </aside>
      <div className="main">
        <header>
          <button className="menu" onClick={() => setMobile(true)} aria-label="Open navigation"><Menu /></button>
          <div className="profile-chip"><span>{profile.character.slice(0, 1)}</span><div><small>Current playthrough</small><b>{profile.character}</b></div></div>
          <button className="search-btn" onClick={() => setSearchOpen(true)} aria-label="Search"><Search /><span>Search the Lands Between</span><kbd>Ctrl K</kbd></button>
          <div className="level"><small>Rune level</small><b>{profile.level}</b></div>
        </header>
        <main>{children}</main>
      </div>
      {mobile && <button className="scrim" onClick={() => setMobile(false)} aria-label="Close" />}
      <SearchDialog />
      {toast && <div className="toast" role="status"><Check />{toast}</div>}
    </div>
  );
}

type Hit = { type: string; name: string; sub: string; path: string };
const searchIndex: Hit[] = [
  ...bosses.map(b => ({ type: 'Boss', name: b.name, sub: `${b.location} · ${b.region}`, path: `/bosses?q=${encodeURIComponent(b.name)}` })),
  ...quests.map(q => ({ type: 'Quest', name: q.name, sub: q.kind, path: `/quests?q=${encodeURIComponent(q.name)}` })),
  ...itemCategories.flatMap(c => c.items.map(i => ({ type: i.category, name: i.name, sub: i.subcategory ?? c.label, path: `/collections?tab=${c.key}&q=${encodeURIComponent(i.name)}` }))),
  ...graces.map(g => ({ type: 'Grace', name: g.name, sub: `${g.area} · ${g.region}`, path: `/world?tab=graces&q=${encodeURIComponent(g.name)}` })),
  ...dungeons.map(d => ({ type: 'Dungeon', name: d.name, sub: `${d.type} · ${d.region}`, path: `/world?tab=dungeons&q=${encodeURIComponent(d.name)}` })),
  ...npcs.map(n => ({ type: 'NPC', name: n.name, sub: n.region ?? '', path: `/world?tab=npcs&q=${encodeURIComponent(n.name)}` })),
  ...[...new Set(collectibles.map(c => c.kind))].map(k => ({ type: 'Collectible', name: k, sub: 'All locations', path: `/collectibles?kind=${encodeURIComponent(k)}` })),
];

function SearchDialog() {
  const open = useStore(s => s.searchOpen);
  const setOpen = useStore(s => s.setSearchOpen);
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const all = useMemo(() => {
    if (q.trim().length < 2) return [];
    const n = norm(q.trim());
    const hits = searchIndex.filter(x => norm(x.name).includes(n));
    return hits.sort((a, b) => Number(!norm(a.name).startsWith(n)) - Number(!norm(b.name).startsWith(n)) || a.name.length - b.name.length);
  }, [q]);
  if (!open) return null;
  const shown = all.slice(0, 12);
  return (
    <div className="dialog-back" onMouseDown={() => setOpen(false)}>
      <div className="search-dialog" role="dialog" aria-label="Search" onMouseDown={e => e.stopPropagation()}>
        <div className="search-line">
          <Search /><input autoFocus placeholder={`Search ${fmt(searchIndex.length)} records…`} value={q} onChange={e => setQ(e.target.value)} />
          <button onClick={() => setOpen(false)}>ESC</button>
        </div>
        <div className="results">
          {q.trim().length < 2 ? <p>Search bosses, quests, items, Sites of Grace, dungeons and NPCs.</p>
            : shown.length ? <>
              {shown.map(r => (
                <button key={r.type + r.path} onClick={() => { navigate(r.path); setOpen(false); }}><span>{r.type}</span><b>{r.name}</b><small>{r.sub}</small></button>
              ))}
              {all.length > shown.length && <p>{fmt(all.length - shown.length)} more matches. Refine your search.</p>}
            </> : <p>No record matches “{q}”.</p>}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Archive, BookOpen, Check, ChevronDown, Flame, LayoutDashboard, Menu, Search, Settings, Shield, SlidersHorizontal, Skull, Swords, Trophy, X,
} from 'lucide-react';
import { bosses, collectibles, dungeons, graces, itemCategories, npcs, quests } from './data';
import { activeProfile, useStore } from './store';

export const fmt = (n: number) => new Intl.NumberFormat().format(n);
export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export const matches = (q: string, ...fields: (string | undefined)[]) => !q || fields.some(f => f && norm(f).includes(norm(q)));
/** Respect the app-wide "Show Shadow of the Erdtree content" preference. */
export const useDlcFilter = () => { const show = useStore(s => s.showDlc); return <T extends { dlc: boolean }>(r: T) => show || !r.dlc; };

const nav = [
  ['/', 'Overview', LayoutDashboard], ['/bosses', 'Bosses', Skull], ['/quests', 'Quests', BookOpen],
  ['/places', 'Places', Flame], ['/items', 'Items', Swords], ['/achievements', 'Achievements', Trophy],
] as const;
const secondary = [['/character', 'Character', Shield], ['/profiles', 'Playthroughs', Archive], ['/settings', 'Settings', Settings]] as const;

/** One-line progress: label, count and a thin bar. */
export function Progress({ value, total, label }: { value: number; total: number; label?: string }) {
  const pc = total ? Math.round((value / total) * 100) : 0;
  return (
    <div className="progress">
      {label && <span className="progress-label">{label}</span>}
      <div className="bar" role="progressbar" aria-valuenow={pc} aria-valuemin={0} aria-valuemax={100} aria-label={label ?? 'Progress'}><i style={{ width: `${pc}%` }} /></div>
      <span className="progress-count">{fmt(value)}/{fmt(total)}</span>
    </div>
  );
}

export function PageHead({ title, actions }: { title: string; actions?: ReactNode }) {
  return <div className="page-head"><h1>{title}</h1>{actions && <div className="head-actions">{actions}</div>}</div>;
}

/** Search + one always-visible control; everything else sits behind a "Filters" button. */
export function FilterBar({ q, onQ, placeholder, primary, children, active }: {
  q: string; onQ: (v: string) => void; placeholder: string; primary?: ReactNode; children?: ReactNode; active?: number;
}) {
  const [open, setOpen] = useState(false);
  return <>
    <div className="filterbar">
      <label className="search-field"><Search /><input type="search" placeholder={placeholder} value={q} onChange={e => onQ(e.target.value)} aria-label={placeholder} /></label>
      {primary}
      {children && <button className={`filter-btn ${open || active ? 'on' : ''}`} aria-expanded={open} onClick={() => setOpen(!open)}>
        <SlidersHorizontal /> Filters{active ? <b>{active}</b> : null}
      </button>}
    </div>
    {open && children && <div className="filter-panel">{children}</div>}
  </>;
}

/** Collapsible group with a title and a progress count (region sections, quest cards). */
export function Section({ title, done, total, unit, children, defaultOpen = false, id }: {
  title: string; done: number; total: number; unit?: string; children: ReactNode; defaultOpen?: boolean; id?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  useEffect(() => { if (defaultOpen) setOpen(true); }, [defaultOpen]);
  const pc = total ? (done / total) * 100 : 0;
  return (
    <section className={`section ${open ? 'open' : ''}`} id={id}>
      <button className="section-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="section-title">{title}</span>
        <span className="section-count">{done}/{total}{unit ? ` ${unit}` : ''}</span>
        <ChevronDown className="chev" />
        <i className="section-bar" style={{ width: `${pc}%` }} />
      </button>
      {open && <div className="section-body">{children}</div>}
    </section>
  );
}

/** Renders long lists in pages so thousands of records stay responsive; every record remains reachable. */
export function usePaged<T>(rows: T[], size = 60, resetKey = '') {
  const [n, setN] = useState(size);
  useEffect(() => setN(size), [resetKey, size]);
  return { shown: rows.slice(0, n), more: rows.length - n, showMore: () => setN(v => v + size * 2), showAll: () => setN(rows.length) };
}
export function MoreButton({ more, showMore, showAll }: { more: number; showMore: () => void; showAll: () => void }) {
  if (more <= 0) return null;
  return <div className="more-row"><button onClick={showMore}>Show more</button><button onClick={showAll}>Show all ({fmt(more)})</button></div>;
}

export function Shell({ children }: { children: ReactNode }) {
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState(false);
  const profile = useStore(activeProfile);
  const setSearchOpen = useStore(s => s.setSearchOpen);
  const toast = useStore(s => s.toast);
  const clearToast = useStore(s => s.clearToast);
  const location = useLocation();
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => { setDrawer(false); setMenu(false); window.scrollTo(0, 0); }, [location.pathname]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearchOpen(true); }
      if (e.key === 'Escape') { setSearchOpen(false); setMenu(false); setDrawer(false); }
    };
    const click = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false); };
    addEventListener('keydown', h); addEventListener('mousedown', click);
    return () => { removeEventListener('keydown', h); removeEventListener('mousedown', click); };
  }, [setSearchOpen]);
  useEffect(() => { if (!toast) return; const t = setTimeout(clearToast, 2200); return () => clearTimeout(t); }, [toast, clearToast]);
  return (
    <div className="shell">
      <aside className={drawer ? 'open' : ''}>
        <div className="brand"><span className="sigil">✦</span><b>Tarnished</b>
          <button className="mobile-close" onClick={() => setDrawer(false)} aria-label="Close navigation"><X /></button></div>
        <nav aria-label="Main">
          {nav.map(([to, label, Icon]) => <NavLink key={to} to={to} end={to === '/'}><Icon /><span>{label}</span></NavLink>)}
        </nav>
        <nav aria-label="Account" className="nav-secondary">
          {secondary.map(([to, label, Icon]) => <NavLink key={to} to={to}><Icon /><span>{label}</span></NavLink>)}
        </nav>
      </aside>
      <div className="main">
        <header>
          <button className="menu" onClick={() => setDrawer(true)} aria-label="Open navigation"><Menu /></button>
          <button className="search-btn" onClick={() => setSearchOpen(true)}><Search /><span>Search</span><kbd>Ctrl K</kbd></button>
          <div className="account" ref={menuRef}>
            <button className="account-btn" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
              <span className="avatar">{profile.character.slice(0, 1)}</span><span className="account-name">{profile.character}</span><small>Lv {profile.level}</small>
            </button>
            {menu && <div className="account-menu" role="menu">
              {secondary.map(([to, label, Icon]) => <NavLink key={to} to={to} role="menuitem"><Icon />{label}</NavLink>)}
            </div>}
          </div>
        </header>
        <main>{children}</main>
      </div>
      {drawer && <button className="scrim" onClick={() => setDrawer(false)} aria-label="Close" />}
      <SearchDialog />
      {toast && <div className="toast" role="status"><Check />{toast}</div>}
    </div>
  );
}

type Hit = { type: string; name: string; sub: string; path: string; dlc: boolean };
const searchIndex: Hit[] = [
  ...bosses.map(b => ({ type: 'Boss', name: b.name, sub: `${b.location} · ${b.region}`, path: `/bosses?q=${encodeURIComponent(b.name)}`, dlc: b.dlc })),
  ...quests.map(q => ({ type: 'Quest', name: q.name, sub: q.kind, path: `/quests?q=${encodeURIComponent(q.name)}`, dlc: q.dlc })),
  ...itemCategories.flatMap(c => c.items.map(i => ({ type: i.category, name: i.name, sub: i.subcategory ?? c.label, path: `/items?cat=${c.key}&q=${encodeURIComponent(i.name)}`, dlc: i.dlc }))),
  ...graces.map(g => ({ type: 'Grace', name: g.name, sub: `${g.area} · ${g.region}`, path: `/places?q=${encodeURIComponent(g.name)}`, dlc: g.dlc })),
  ...dungeons.map(d => ({ type: 'Dungeon', name: d.name, sub: `${d.type} · ${d.region}`, path: `/places?tab=dungeons&q=${encodeURIComponent(d.name)}`, dlc: d.dlc })),
  ...npcs.map(n => ({ type: 'NPC', name: n.name, sub: n.region ?? '', path: `/places?tab=npcs&q=${encodeURIComponent(n.name)}`, dlc: n.dlc })),
  ...[...new Set(collectibles.map(c => c.kind))].map(k => ({ type: 'Collectible', name: k, sub: 'All locations', path: `/items?cat=${encodeURIComponent(k)}`, dlc: false })),
];

function SearchDialog() {
  const open = useStore(s => s.searchOpen);
  const setOpen = useStore(s => s.setSearchOpen);
  const showDlc = useStore(s => s.showDlc);
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const all = useMemo(() => {
    if (q.trim().length < 2) return [];
    const n = norm(q.trim());
    return searchIndex.filter(x => (showDlc || !x.dlc) && norm(x.name).includes(n))
      .sort((a, b) => Number(!norm(a.name).startsWith(n)) - Number(!norm(b.name).startsWith(n)) || a.name.length - b.name.length);
  }, [q, showDlc]);
  if (!open) return null;
  const shown = all.slice(0, 10);
  return (
    <div className="dialog-back" onMouseDown={() => setOpen(false)}>
      <div className="search-dialog" role="dialog" aria-label="Search" onMouseDown={e => e.stopPropagation()}>
        <div className="search-line">
          <Search /><input autoFocus placeholder="Bosses, items, places, quests…" value={q} onChange={e => setQ(e.target.value)} aria-label="Search everything" />
          <button onClick={() => setOpen(false)} aria-label="Close search"><X /></button>
        </div>
        <div className="results">
          {q.trim().length < 2 ? <p>Type at least two letters.</p>
            : shown.length ? <>
              {shown.map(r => <button key={r.type + r.path} onClick={() => { navigate(r.path); setOpen(false); setQ(''); }}><b>{r.name}</b><small>{r.type} · {r.sub}</small></button>)}
              {all.length > shown.length && <p>{fmt(all.length - shown.length)} more. Keep typing to narrow it down.</p>}
            </> : <p>Nothing matches “{q}”.</p>}
        </div>
      </div>
    </div>
  );
}

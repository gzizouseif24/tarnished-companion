import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Check, ExternalLink, X } from 'lucide-react';
import { bossById, dungeons, graces, mapLayers, npcs } from '../data';
import { activeProfile, useStore } from '../store';
import type { MapLayer, Profile } from '../types';
import { Progress, norm } from '../ui';

const NATIVE_ZOOM = 6; // tiles are cut so that zoom 6 = full image resolution (see pipeline/fetch_maps.py)
type Manifest = { layers: Partial<Record<MapLayer, { maxZoom: number }>> };
type Kind = 'grace' | 'dungeon' | 'npc';
type Pos = { layer: MapLayer; x: number; y: number; approx?: boolean };
/** One thing that can be shown on the map. */
type Place = { kind: Kind; id: string; name: string; sub: string; dlc: boolean; pos: Pos; search: string; wiki?: string };

const PLACES: Place[] = [
  ...graces.map(g => ({ kind: 'grace' as const, id: g.id, name: g.name, sub: g.area !== g.region ? `${g.area} · ${g.region}` : g.region, dlc: g.dlc, pos: g.map, search: `${g.name} ${g.area}` })),
  ...dungeons.filter(d => d.map).map(d => ({ kind: 'dungeon' as const, id: d.id, name: d.name, sub: `${d.type} · ${d.region}`, dlc: d.dlc, pos: d.map!, search: `${d.name} ${d.type}`, wiki: d.wiki })),
  ...npcs.filter(n => n.map).map(n => ({ kind: 'npc' as const, id: n.id, name: n.name, sub: `First met: ${n.firstLocation ?? n.map!.near}`, dlc: n.dlc, pos: n.map!, search: `${n.name} ${n.firstLocation ?? ''}`, wiki: n.wiki })),
];
const KIND_LABEL: Record<Kind, string> = { grace: 'Sites of Grace', dungeon: 'Dungeons', npc: 'NPCs' };

// Pin icons (inline SVG so they render inside Leaflet's own DOM). Graces stay as canvas circles.
const GATE = '<path d="M5 20V9l3-3 4 2 4-2 3 3v11h-4v-5a3 3 0 0 0-6 0v5z"/>';
const PERSON = '<circle cx="12" cy="8" r="3.4"/><path d="M5.5 20c0-3.8 2.9-6.3 6.5-6.3s6.5 2.5 6.5 6.3z"/>';
function pinIcon(kind: 'dungeon' | 'npc', done: boolean, selected: boolean, count: number, shifted = false) {
  const cls = `pin pin-${kind}${done ? ' done' : ''}${selected ? ' sel' : ''}`;
  const badge = count > 1 ? `<b class="pin-count">${count}</b>` : '';
  return L.divIcon({
    // shifted: an NPC pin sharing its spot with a dungeon pin leans right so both stay visible
    className: 'pin-wrap', iconSize: [28, 34], iconAnchor: shifted ? [-4, 30] : [14, 34],
    html: `<div class="${cls}"><svg viewBox="0 0 24 24" aria-hidden="true">${kind === 'dungeon' ? GATE : PERSON}</svg>${badge}</div>`,
  });
}
const isDone = (p: Profile, x: Place) => x.kind === 'grace' ? !!p.graces[x.id] : x.kind === 'dungeon' ? !!p.dungeons[x.id] : false;

const RANK: Record<Kind, number> = { dungeon: 0, npc: 1, grace: 2 };
/** Everything within a few map pixels of a point (so a dungeon and its entrance grace show together). */
const near = (list: Place[], pos: Pos, r = 40) => list.filter(x => x.pos.layer === pos.layer && Math.abs(x.pos.x - pos.x) <= r && Math.abs(x.pos.y - pos.y) <= r)
  .sort((a, b) => RANK[a.kind] - RANK[b.kind]);

/** Things at exactly the same spot share one marker (e.g. Royal vs Ashen Capital graces). */
function group(list: Place[]) {
  const m = new Map<string, Place[]>();
  for (const x of list) { const k = `${x.kind}:${x.pos.x},${x.pos.y}`; m.set(k, [...(m.get(k) ?? []), x]); }
  return [...m.values()];
}

export function WorldMap({ q }: { q: string }) {
  const p = useStore(activeProfile);
  const toggle = useStore(s => s.toggle);
  const showDlc = useStore(s => s.showDlc);
  const layers = (Object.keys(mapLayers) as MapLayer[]).filter(l => showDlc || l !== 'dlc');
  const [layer, setLayer] = useState<MapLayer>('surface');
  const [shown, setShown] = useState<Record<Kind, boolean>>({ grace: true, dungeon: true, npc: true });
  const [selected, setSelected] = useState<Place[] | null>(null);
  const [tiles, setTiles] = useState<'loading' | 'ok' | 'missing'>('loading');
  const [zoom, setZoom] = useState(0);
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markers = useRef<L.LayerGroup | null>(null);
  const onLayer = useMemo(() => PLACES.filter(x => x.pos.layer === layer && (showDlc || !x.dlc)), [layer, showDlc]);
  const visible = useMemo(() => onLayer.filter(x => shown[x.kind]), [onLayer, shown]);
  const graceCount = onLayer.filter(x => x.kind === 'grace');

  useEffect(() => {
    fetch('/maps/manifest.json').then(r => (r.ok ? r.json() : Promise.reject()))
      .then((m: Manifest) => setTiles(m.layers?.surface ? 'ok' : 'missing')).catch(() => setTiles('missing'));
  }, []);

  useEffect(() => {
    if (tiles !== 'ok' || !el.current || map.current) return;
    map.current = L.map(el.current, { crs: L.CRS.Simple, minZoom: 1, maxZoom: NATIVE_ZOOM + 1, zoomSnap: 0.5, attributionControl: false, preferCanvas: true });
    markers.current = L.layerGroup().addTo(map.current);
    map.current.on('zoomend', () => setZoom(map.current!.getZoom()));
    return () => { map.current?.remove(); map.current = null; };
  }, [tiles]);

  useEffect(() => {
    const m = map.current; if (!m) return;
    const { width, height } = mapLayers[layer];
    const bounds = L.latLngBounds(m.unproject([0, height], NATIVE_ZOOM), m.unproject([width, 0], NATIVE_ZOOM));
    m.eachLayer(l => { if (l instanceof L.TileLayer) m.removeLayer(l); });
    L.tileLayer(`/maps/${layer}/{z}/{x}/{y}.webp`, { bounds, maxNativeZoom: NATIVE_ZOOM, minNativeZoom: 0, noWrap: true, tileSize: 256 }).addTo(m);
    m.setMaxBounds(bounds.pad(0.15));
    m.fitBounds(bounds);
    setSelected(null);
  }, [layer, tiles]);

  // draw markers: graces as circles (canvas), dungeons and NPCs as pins
  useEffect(() => {
    const m = map.current, g = markers.current; if (!m || !g) return;
    g.clearLayers();
    const far = m.getZoom() < 3;
    const dungeonSpots = new Set(visible.filter(x => x.kind === 'dungeon').map(x => `${x.pos.x},${x.pos.y}`));
    for (const grp of group(visible)) {
      const first = grp[0];
      const ll = m.unproject([first.pos.x, first.pos.y], NATIVE_ZOOM);
      const done = grp.every(x => isDone(p, x));
      const sel = !!selected?.some(x => x.id === first.id);
      const tip = grp.map(x => x.name).join(' / ');
      if (first.kind === 'grace') {
        L.circleMarker(ll, { radius: sel ? 11 : far ? 4 : 7, weight: sel ? 3 : 2, color: sel ? '#ffffff' : done ? '#2b2414' : '#f3dc93', fillColor: done ? '#d5bd78' : '#1a1a14', fillOpacity: done ? 1 : 0.75 })
          .bindTooltip(tip, { direction: 'top', offset: [0, -6] }).on('click', () => setSelected(near(visible, first.pos))).addTo(g);
      } else {
        if (far && !sel) continue; // pins appear once zoomed in a little, to keep the overview readable
        const shifted = first.kind === 'npc' && dungeonSpots.has(`${first.pos.x},${first.pos.y}`);
        L.marker(ll, { icon: pinIcon(first.kind, done, sel, grp.length, shifted), riseOnHover: true, zIndexOffset: first.kind === 'dungeon' ? 200 : 100, keyboard: true, title: tip })
          .bindTooltip(tip, { direction: 'top', offset: [0, -34] }).on('click', () => setSelected(near(visible, first.pos))).addTo(g);
      }
    }
  }, [visible, p.graces, p.dungeons, tiles, zoom < 3, selected]); // eslint-disable-line react-hooks/exhaustive-deps

  // search: jump to the first match (graces, dungeons, NPCs), switching layer first if needed
  const pending = useRef<Place | null>(null);
  useEffect(() => {
    if (q.trim().length < 2) return;
    const n = norm(q.trim());
    const ok = (x: Place) => (showDlc || !x.dlc) && shown[x.kind];
    const byRank = (a: Place, b: Place) => RANK[a.kind] - RANK[b.kind];
    const pool = PLACES.filter(ok);
    const hit = pool.filter(x => norm(x.name) === n).sort(byRank)[0] ?? pool.filter(x => norm(x.name).startsWith(n)).sort(byRank)[0]
      ?? pool.filter(x => norm(x.name).includes(n)).sort(byRank)[0] ?? pool.find(x => norm(x.search).includes(n));
    if (!hit) return;
    pending.current = hit;
    if (hit.pos.layer !== layer) setLayer(hit.pos.layer);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const hit = pending.current, m = map.current;
    if (!hit || !m || hit.pos.layer !== layer) return;
    pending.current = null;
    m.flyTo(m.unproject([hit.pos.x, hit.pos.y], NATIVE_ZOOM), 5, { duration: 0.6 });
    const here = near(onLayer.filter(x => shown[x.kind]), hit.pos);
    setSelected([hit, ...here.filter(x => x.id !== hit.id)]);
  }, [q, layer, tiles, onLayer]);

  if (tiles === 'missing') return (
    <div className="card map-missing">
      <h2>Map images not downloaded yet</h2>
      <p className="hint">The world map comes from the Elden Ring Wiki and is downloaded to this computer only (it is never committed). Run this once in the project folder, then reload:</p>
      <pre>npm run maps</pre>
      <p className="hint">It needs Python 3 with Pillow (<code>py -m pip install pillow</code> on Windows) and takes about a minute. Meanwhile, use the Graces, Dungeons and NPCs lists.</p>
    </div>
  );

  return <>
    <div className="map-bar">
      <div className="segmented" role="tablist" aria-label="Map layer">{layers.map(l => (
        <button key={l} role="tab" aria-selected={l === layer} className={l === layer ? 'active' : ''} onClick={() => setLayer(l)}>{mapLayers[l].label}</button>
      ))}</div>
      <div className="kind-chips" role="group" aria-label="Show on map">{(Object.keys(KIND_LABEL) as Kind[]).map(k => (
        <button key={k} className={`chip chip-${k} ${shown[k] ? 'on' : ''}`} aria-pressed={shown[k]} onClick={() => setShown(s => ({ ...s, [k]: !s[k] }))}>
          <i aria-hidden="true" />{KIND_LABEL[k]} <small>{onLayer.filter(x => x.kind === k).length}</small>
        </button>
      ))}</div>
    </div>
    <Progress label="Graces found" value={graceCount.filter(x => isDone(p, x)).length} total={graceCount.length} />
    {mapLayers[layer].approximate && <p className="hint">Positions on this map are approximate (within a short distance).</p>}
    <div className="map-wrap">
      <div ref={el} className="leaflet-host" aria-label={`${mapLayers[layer].label} map`} />
      {selected && <div className="map-sheet" role="dialog" aria-label="Places here">
        <button className="sheet-close" onClick={() => setSelected(null)} aria-label="Close"><X /></button>
        {selected.map(x => {
          const done = isDone(p, x);
          const bosses = x.kind === 'dungeon' ? (dungeons.find(d => d.id === x.id)?.bosses ?? []).map(id => bossById.get(id)!).filter(Boolean) : [];
          return <div className="sheet-row" key={x.id}>
            <span><b><em className={`kind-dot dot-${x.kind}`} aria-label={KIND_LABEL[x.kind]} />{x.name}</b><small>{x.sub}{bosses.length ? ` · bosses ${bosses.filter(b => p.bosses[b.id] === 'defeated').length}/${bosses.length}` : ''}</small></span>
            {x.kind === 'grace' && <button className={done ? 'gold-btn' : 'plain-btn'} aria-pressed={done} onClick={() => toggle('graces', x.id)}>{done ? <><Check /> Found</> : 'Mark found'}</button>}
            {x.kind === 'dungeon' && <button className={done ? 'gold-btn' : 'plain-btn'} aria-pressed={done} onClick={() => toggle('dungeons', x.id)}>{done ? <><Check /> Cleared</> : 'Mark cleared'}</button>}
            {x.kind === 'npc' && x.wiki && <a className="plain-btn" href={x.wiki} target="_blank" rel="noreferrer">Wiki <ExternalLink /></a>}
          </div>;
        })}
      </div>}
    </div>
  </>;
}

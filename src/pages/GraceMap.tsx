import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Check, X } from 'lucide-react';
import { graces, mapLayers } from '../data';
import { activeProfile, useStore } from '../store';
import type { Grace, MapLayer } from '../types';
import { Progress, norm } from '../ui';

const NATIVE_ZOOM = 6; // tiles are cut so that zoom 6 = full image resolution (see pipeline/fetch_maps.py)
type Manifest = { layers: Partial<Record<MapLayer, { maxZoom: number }>> };

/** Graces at exactly the same spot (e.g. Royal vs Ashen Capital) share one marker. */
function groupByPosition(list: Grace[]) {
  const m = new Map<string, Grace[]>();
  for (const g of list) { const k = `${g.map.x},${g.map.y}`; m.set(k, [...(m.get(k) ?? []), g]); }
  return [...m.values()];
}

export function GraceMap({ q }: { q: string }) {
  const p = useStore(activeProfile);
  const toggle = useStore(s => s.toggle);
  const showDlc = useStore(s => s.showDlc);
  const layers = (Object.keys(mapLayers) as MapLayer[]).filter(l => showDlc || l !== 'dlc');
  const [layer, setLayer] = useState<MapLayer>('surface');
  const [selected, setSelected] = useState<Grace[] | null>(null);
  const [tiles, setTiles] = useState<'loading' | 'ok' | 'missing'>('loading');
  const [zoom, setZoom] = useState(0);
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markers = useRef<L.LayerGroup | null>(null);
  const onLayer = useMemo(() => graces.filter(g => g.map.layer === layer), [layer]);
  const groups = useMemo(() => groupByPosition(onLayer), [onLayer]);
  const found = onLayer.filter(g => p.graces[g.id]).length;

  useEffect(() => {
    fetch('/maps/manifest.json').then(r => (r.ok ? r.json() : Promise.reject()))
      .then((m: Manifest) => setTiles(m.layers?.surface ? 'ok' : 'missing')).catch(() => setTiles('missing'));
  }, []);

  // create the map once tiles are known to exist
  useEffect(() => {
    if (tiles !== 'ok' || !el.current || map.current) return;
    map.current = L.map(el.current, { crs: L.CRS.Simple, minZoom: 1, maxZoom: NATIVE_ZOOM + 1, zoomSnap: 0.5, attributionControl: false, preferCanvas: true, zoomControl: true });
    markers.current = L.layerGroup().addTo(map.current);
    map.current.on('zoomend', () => setZoom(map.current!.getZoom()));
    return () => { map.current?.remove(); map.current = null; };
  }, [tiles]);

  // switch layer: tiles + bounds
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

  // draw markers (re-drawn when progress changes)
  useEffect(() => {
    const m = map.current, g = markers.current; if (!m || !g) return;
    g.clearLayers();
    for (const grp of groups) {
      const done = grp.every(x => p.graces[x.id]);
      const isSel = !!selected?.some(x => x.id === grp[0].id);
      const ll = m.unproject([grp[0].map.x, grp[0].map.y], NATIVE_ZOOM);
      L.circleMarker(ll, { radius: isSel ? 11 : m.getZoom() < 3 ? 4 : 7, weight: isSel ? 3 : 2, color: isSel ? '#ffffff' : done ? '#2b2414' : '#f3dc93', fillColor: done ? '#d5bd78' : '#1a1a14', fillOpacity: done ? 1 : 0.75 })
        .bindTooltip(grp.map(x => x.name).join(' / '), { direction: 'top', offset: [0, -6] })
        .on('click', () => setSelected(grp)).addTo(g);
    }
  }, [groups, p.graces, tiles, zoom < 3, selected]); // eslint-disable-line react-hooks/exhaustive-deps

  // search: when the query changes, jump to the first matching grace (switching layer first if needed)
  const pending = useRef<Grace | null>(null);
  useEffect(() => {
    if (q.trim().length < 2) return;
    const n = norm(q.trim());
    const ok = (g: Grace) => showDlc || !g.dlc;
    const hit = graces.find(g => ok(g) && norm(g.name).includes(n)) ?? graces.find(g => ok(g) && norm(g.area).includes(n));
    if (!hit) return;
    pending.current = hit;
    if (hit.map.layer !== layer) setLayer(hit.map.layer);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const hit = pending.current, m = map.current;
    if (!hit || !m || hit.map.layer !== layer) return;
    pending.current = null;
    m.flyTo(m.unproject([hit.map.x, hit.map.y], NATIVE_ZOOM), 5, { duration: 0.6 });
    setSelected(groupByPosition(onLayer).find(grp => grp.some(x => x.id === hit.id)) ?? [hit]);
  }, [q, layer, tiles, onLayer]);

  if (tiles === 'missing') return (
    <div className="card map-missing">
      <h2>Map images not downloaded yet</h2>
      <p className="hint">The world map comes from the Elden Ring Wiki and is downloaded to this computer only (it is never committed). Run this once in the project folder, then reload:</p>
      <pre>npm run maps</pre>
      <p className="hint">It needs Python 3 with Pillow (<code>py -m pip install pillow</code> on Windows) and takes about a minute. Meanwhile, use the List view.</p>
    </div>
  );

  return <>
    <div className="map-bar">
      <div className="segmented" role="tablist" aria-label="Map layer">{layers.map(l => (
        <button key={l} role="tab" aria-selected={l === layer} className={l === layer ? 'active' : ''} onClick={() => setLayer(l)}>{mapLayers[l].label}</button>
      ))}</div>
      <Progress value={found} total={onLayer.length} />
    </div>
    {mapLayers[layer].approximate && <p className="hint">Positions on this map are approximate (within a short distance).</p>}
    <div className="map-wrap">
      <div ref={el} className="leaflet-host" aria-label={`${mapLayers[layer].label} map`} />
      {selected && <div className="map-sheet" role="dialog" aria-label="Site of Grace">
        <button className="sheet-close" onClick={() => setSelected(null)} aria-label="Close"><X /></button>
        {selected.map(g => {
          const done = !!p.graces[g.id];
          return <div className="sheet-row" key={g.id}>
            <span><b>{g.name}</b><small>{g.area}{g.region !== g.area ? ` · ${g.region}` : ''}</small></span>
            <button className={done ? 'gold-btn' : 'plain-btn'} aria-pressed={done} onClick={() => toggle('graces', g.id)}>{done ? <><Check /> Found</> : 'Mark found'}</button>
          </div>;
        })}
      </div>}
    </div>
  </>;
}

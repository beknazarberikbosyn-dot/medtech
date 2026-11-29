import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed, Mic, Plus, X } from 'lucide-react';
import { useStore } from '../state/store';
import { useNoiseMeter } from '../hooks/useNoiseMeter';
import { SEED_PLACES, distanceM, DEMO_POSITION } from '../lib/places';
import type { QuietPlace } from '../lib/types';
import { fmt } from '../i18n';
import { toast } from '../components/Toast';

type Filter = 'all' | 'quietRoom' | 'lift' | 'under60';
const CENTER: [number, number] = [51.128, 71.43];

function dbClass(db: number) {
  return db < 55 ? 'quiet' : db <= 70 ? 'mid' : 'loud';
}

function icon(p: QuietPlace, selected: boolean) {
  return L.divIcon({
    className: '',
    html: `<span class="pin pin--${dbClass(p.avgDb)}${selected ? ' is-sel' : ''}${p.userAdded ? ' pin--user' : ''}"><b>${p.avgDb}</b></span>`,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
  });
}

function FlyTo({ to }: { to: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (to) map.flyTo(to, Math.max(map.getZoom(), 14), { duration: 0.6 });
  }, [to, map]);
  return null;
}

function Picker({ active, onPick }: { active: boolean; onPick: (ll: [number, number]) => void }) {
  useMapEvents({
    click(e) {
      if (active) onPick([e.latlng.lat, e.latlng.lng]);
    },
  });
  return null;
}

export default function MapPage() {
  const { t, lang, userPlaces, addPlace } = useStore();
  const [params] = useSearchParams();
  const [filter, setFilter] = useState<Filter>('all');
  const [sel, setSel] = useState<string | null>(params.get('focus'));
  const [fly, setFly] = useState<[number, number] | null>(null);
  const [adding, setAdding] = useState(false);

  const places = useMemo(() => [...SEED_PLACES, ...userPlaces], [userPlaces]);
  const shown = useMemo(
    () =>
      places
        .filter((p) =>
          filter === 'quietRoom' ? p.quietRoom : filter === 'lift' ? p.liftWorks : filter === 'under60' ? p.avgDb < 60 : true,
        )
        .sort((a, b) => a.avgDb - b.avgDb),
    [places, filter],
  );
  const selected = places.find((p) => p.id === sel) ?? null;

  useEffect(() => {
    if (selected) setFly([selected.lat, selected.lng]);
    // only when selection changes
  }, [sel]);

  const dist = (p: QuietPlace) => {
    const m = distanceM(DEMO_POSITION, p);
    return m < 1000 ? fmt(t.map.distance, { m: Math.round(m / 10) * 10 }) : fmt(t.map.distanceKm, { km: (m / 1000).toFixed(1) });
  };

  // ---- add measurement ----
  const [point, setPoint] = useState<[number, number] | null>(null);
  const [name, setName] = useState('');
  const [db, setDb] = useState<number | ''>('');
  const [tags, setTags] = useState({ quietRoom: false, liftWorks: true, bright: false, crowd: false });
  const meter = useNoiseMeter();
  const [left, setLeft] = useState(0);
  const samples = useRef<number[]>([]);

  useEffect(() => {
    if (left <= 0) return;
    if (meter.db !== null) samples.current.push(meter.db);
    const id = window.setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [left, meter.db]);

  useEffect(() => {
    if (left === 0 && samples.current.length && meter.status === 'on') {
      const avg = Math.round(samples.current.reduce((a, b) => a + b, 0) / samples.current.length);
      setDb(avg);
      meter.stop();
      samples.current = [];
    }
  }, [left, meter]);

  const measure = async () => {
    samples.current = [];
    await meter.start();
    setLeft(10);
  };

  const useMyLocation = () => {
    navigator.geolocation?.getCurrentPosition(
      (p) => {
        const ll: [number, number] = [p.coords.latitude, p.coords.longitude];
        setPoint(ll);
        setFly(ll);
      },
      () => toast(t.sos.locDenied),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const save = () => {
    if (!point) {
      toast(t.map.needPoint);
      return;
    }
    const nm = name.trim() || `${point[0].toFixed(4)}, ${point[1].toFixed(4)}`;
    const p: QuietPlace = {
      id: `user-${Date.now()}`,
      name: { kk: nm, ru: nm, en: nm },
      lat: point[0],
      lng: point[1],
      kind: 'other',
      avgDb: typeof db === 'number' ? db : 50,
      measurements: 1,
      ...tags,
      userAdded: true,
    };
    addPlace(p);
    setAdding(false);
    setPoint(null);
    setName('');
    setDb('');
    setSel(p.id);
    toast(t.map.savedMsg);
  };

  const pointIcon = useMemo(
    () => L.divIcon({ className: '', html: '<span class="pin pin--new"></span>', iconSize: [26, 26], iconAnchor: [13, 13] }),
    [],
  );

  return (
    <div className="mappage">
      <div className="mappage__map">
        <MapContainer center={CENTER} zoom={12} scrollWheelZoom className={`leaflet-host ${adding ? 'is-picking' : ''}`}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
            url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          />
          {shown.map((p) => (
            <Marker
              key={p.id}
              position={[p.lat, p.lng]}
              icon={icon(p, p.id === sel)}
              keyboard
              title={`${p.name[lang]} · ${p.avgDb} ${t.units.db}`}
              eventHandlers={{ click: () => setSel(p.id) }}
            />
          ))}
          {point && <Marker position={point} icon={pointIcon} />}
          <Picker active={adding} onPick={setPoint} />
          <FlyTo to={fly} />
        </MapContainer>
        <div className="map-legend" aria-hidden="true">
          <span>
            <i className="pin-dot pin-dot--quiet" />
            {t.map.legendQuiet}
          </span>
          <span>
            <i className="pin-dot pin-dot--mid" />
            {t.map.legendMid}
          </span>
          <span>
            <i className="pin-dot pin-dot--loud" />
            {t.map.legendLoud}
          </span>
        </div>
      </div>

      <aside className="mappage__panel">
        <div className="mappage__head">
          <div>
            <h1 className="page-h">{t.map.title}</h1>
            <p className="small muted">
              <span className="tag tag--synthetic">{t.common.synthetic}</span> {t.map.sub}
            </p>
          </div>
          {!adding && (
            <button className="btn btn--primary btn--sm" onClick={() => setAdding(true)}>
              <Plus aria-hidden="true" />
              {t.map.add}
            </button>
          )}
        </div>

        {adding ? (
          <section className="add plate" aria-labelledby="add-h">
            <div className="add__head">
              <h2 id="add-h" className="panel__h">
                {t.map.add}
              </h2>
              <button className="iconbtn" onClick={() => setAdding(false)} aria-label={t.common.cancel}>
                <X />
              </button>
            </div>
            <p className="small muted">{t.map.addLead}</p>
            <div className="add__row">
              <button className="btn btn--sm" onClick={useMyLocation}>
                <LocateFixed aria-hidden="true" />
                {t.map.myLocation}
              </button>
              <span className="small num muted">{point ? `${point[0].toFixed(4)}, ${point[1].toFixed(4)}` : t.map.pickHint}</span>
            </div>
            <label className="field">
              <span>{t.map.name}</span>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t.map.namePh} />
            </label>
            <div className="add__row">
              <button className="btn btn--sm" onClick={measure} disabled={left > 0 || meter.status === 'unsupported'}>
                <Mic aria-hidden="true" />
                {left > 0 ? fmt(t.map.measuring, { s: left }) : t.map.measure}
              </button>
              <label className="field add__db">
                <span className="visually-hidden">{t.map.db}</span>
                <input
                  className="input num"
                  inputMode="numeric"
                  value={db}
                  onChange={(e) => setDb(e.target.value === '' ? '' : Math.max(20, Math.min(120, Number(e.target.value) || 0)))}
                  aria-label={t.map.db}
                  placeholder={t.units.db}
                />
              </label>
            </div>
            {(meter.status === 'denied' || meter.status === 'unsupported') && <p className="small warn-text">{t.map.micDenied}</p>}
            <div className="chips" role="group">
              {(
                [
                  ['quietRoom', t.map.tagQuietRoom],
                  ['liftWorks', t.map.tagLift],
                  ['bright', t.map.tagBright],
                  ['crowd', t.map.tagCrowd],
                ] as const
              ).map(([k, label]) => (
                <button key={k} type="button" className="chip" aria-pressed={tags[k]} onClick={() => setTags((s) => ({ ...s, [k]: !s[k] }))}>
                  {label}
                </button>
              ))}
            </div>
            <div className="add__row">
              <button className="btn btn--primary" onClick={save}>
                {t.common.save}
              </button>
              <button className="btn btn--ghost" onClick={() => setAdding(false)}>
                {t.common.cancel}
              </button>
            </div>
          </section>
        ) : (
          <>
            <div className="chips" role="group" aria-label={t.map.title}>
              {(
                [
                  ['all', t.map.all],
                  ['quietRoom', t.map.quietRoom],
                  ['lift', t.map.lift],
                  ['under60', t.map.under60],
                ] as const
              ).map(([k, label]) => (
                <button key={k} type="button" className="chip" aria-pressed={filter === k} onClick={() => setFilter(k)}>
                  {label}
                </button>
              ))}
            </div>

            {selected && (
              <section className="place plate" aria-live="polite">
                <div className="place__head">
                  <h2 className="place__name">{selected.name[lang]}</h2>
                  <span className={`db db--${dbClass(selected.avgDb)} num`}>
                    {selected.avgDb}
                    <small>{t.units.db}</small>
                  </span>
                </div>
                <p className="small muted num">
                  {t.map.avg} · {fmt(t.map.measurements, { n: selected.measurements })} · {dist(selected)}
                </p>
                {selected.note && <p className="place__note">{selected.note[lang]}</p>}
                <div className="place__tags">
                  {selected.quietRoom && <span className="tag tag--calm">{t.map.tagQuietRoom}</span>}
                  <span className={`tag ${selected.liftWorks ? '' : 'tag--warning'}`}>
                    {selected.liftWorks ? t.map.tagLift : t.map.tagNoLift}
                  </span>
                  {selected.bright && <span className="tag tag--rising">{t.map.tagBright}</span>}
                  {selected.crowd && <span className="tag tag--rising">{t.map.tagCrowd}</span>}
                  {selected.userAdded && <span className="tag">{t.map.addedByYou}</span>}
                </div>
                <a
                  className="btn btn--sm"
                  href={`https://www.openstreetmap.org/directions?route=${DEMO_POSITION.lat}%2C${DEMO_POSITION.lng}%3B${selected.lat}%2C${selected.lng}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t.map.route}
                </a>
              </section>
            )}

            <ul className="placelist" aria-label={t.map.list}>
              {shown.map((p) => (
                <li key={p.id}>
                  <button type="button" className={`placelist__row ${p.id === sel ? 'is-sel' : ''}`} onClick={() => setSel(p.id)}>
                    <span className={`db-dot db-dot--${dbClass(p.avgDb)}`} aria-hidden="true" />
                    <span className="placelist__name">{p.name[lang]}</span>
                    <span className="placelist__meta num">
                      {p.avgDb} {t.units.db}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="small muted">{t.map.tilesNote}</p>
      </aside>
    </div>
  );
}

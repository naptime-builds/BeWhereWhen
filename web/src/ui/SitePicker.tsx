import { useMemo, useState } from 'preact/hooks';
import type { Site } from '../engine/types';
import { deviceTimeZone } from '../engine/time';
import { newId } from '../state/store';
import { Sheet } from './Sheet';
import type { MapPicker as MapPickerType, PickedPlace } from './MapPicker';
import { SkyBadge } from './SkyBadge';
import { estimateSkyBrightness } from '../engine/lightPollution';

interface Props {
  sites: Site[];
  currentId: string;
  onSelect: (id: string) => void;
  onSave: (site: Site) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

const blank = (): Site => ({ id: newId(), name: '', lat: NaN, lon: NaN, elevation: 0, tz: deviceTimeZone() });

export function SitePicker({ sites, currentId, onSelect, onSave, onDelete, onClose }: Props) {
  const [draft, setDraft] = useState<Site | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [mapOpen, setMapOpenState] = useState(false);
  // Leaflet is only loaded when the map is first opened.
  const [MapPicker, setMapPicker] = useState<typeof MapPickerType | null>(null);
  const [mapLoadError, setMapLoadError] = useState(false);
  const setMapOpen = (open: boolean) => {
    setMapOpenState(open);
    if (open && !MapPicker) {
      import('./MapPicker')
        .then((m) => setMapPicker(() => m.MapPicker))
        .catch(() => {
          setMapLoadError(true);
          setMapOpenState(false);
        });
    }
  };
  const [skyBusy, setSkyBusy] = useState(false);
  const [skyError, setSkyError] = useState<string | null>(null);
  const zones = useMemo(() => {
    try {
      return (Intl as unknown as { supportedValuesOf(k: string): string[] }).supportedValuesOf('timeZone');
    } catch {
      return [deviceTimeZone()];
    }
  }, []);

  const locate = () => {
    if (!navigator.geolocation) {
      setGeoError('This browser cannot share its location.');
      return;
    }
    setLocating(true);
    setGeoError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setDraft((d) => ({
          ...(d ?? blank()),
          name: d?.name || 'My location',
          lat: Number(pos.coords.latitude.toFixed(5)),
          lon: Number(pos.coords.longitude.toFixed(5)),
          elevation: pos.coords.altitude != null ? Math.round(pos.coords.altitude) : d?.elevation ?? 0,
          tz: deviceTimeZone(),
          sky: null,
        }));
      },
      (err) => {
        setLocating(false);
        setGeoError(err.code === err.PERMISSION_DENIED ? 'Location permission was denied.' : 'Could not get a location fix.');
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 },
    );
  };

  const fromMap = (p: PickedPlace) => {
    setMapOpen(false);
    setDraft((d) => {
      const base = d ?? blank();
      return {
        ...base,
        name: base.name || `Spot ${p.lat.toFixed(2)}, ${p.lon.toFixed(2)}`,
        lat: Number(p.lat.toFixed(5)),
        lon: Number(p.lon.toFixed(5)),
        elevation: p.elevation ?? base.elevation,
        tz: p.tz ?? base.tz,
        sky: p.sky ? { sqm: p.sky.sqm, bortle: p.sky.bortle } : base.sky ?? null,
      };
    });
  };

  const estimateSky = () => {
    if (!draft) return;
    setSkyBusy(true);
    setSkyError(null);
    estimateSkyBrightness(draft.lat, draft.lon)
      .then((e) => setDraft((d) => (d ? { ...d, sky: { sqm: e.sqm, bortle: e.bortle } } : d)))
      .catch(() => setSkyError('Light-pollution estimate needs a connection.'))
      .finally(() => setSkyBusy(false));
  };

  const mapStart = draft && !Number.isNaN(draft.lat) && !Number.isNaN(draft.lon)
    ? { lat: draft.lat, lon: draft.lon }
    : { lat: sites.find((s) => s.id === currentId)?.lat ?? 34.42, lon: sites.find((s) => s.id === currentId)?.lon ?? -119.89 };

  const valid = draft && draft.name.trim() && Math.abs(draft.lat) <= 90 && Math.abs(draft.lon) <= 180;
  const set = (patch: Partial<Site>) => setDraft((d) => ({ ...(d ?? blank()), ...patch }));
  const num = (e: Event) => {
    const v = (e.target as HTMLInputElement).value;
    return v.trim() === '' ? NaN : Number(v);
  };

  return (
    <Sheet title="Sites" onClose={onClose}>
      <ul class="list">
        {sites.map((s) => (
          <li class="site-row">
            <button class={`list-row${s.id === currentId ? ' selected' : ''}`} onClick={() => onSelect(s.id)}>
              <span class="row-title">{s.name}<SkyBadge sky={s.sky} compact /></span>
              <span class="row-sub">
                {s.lat.toFixed(3)}°, {s.lon.toFixed(3)}° · {s.elevation} m · {s.tz}
              </span>
            </button>
            <button class="icon-btn" aria-label={`Edit ${s.name}`} onClick={() => setDraft({ ...s })}>✎</button>
          </li>
        ))}
      </ul>

      <div class="row-buttons">
        <button class="primary" onClick={() => setMapOpen(true)}>🗺 Pick on map</button>
        <button onClick={locate} disabled={locating}>{locating ? 'Locating…' : '◎ Use my location'}</button>
        <button onClick={() => setDraft(blank())}>+ Add manually</button>
      </div>
      {geoError && <p class="error">{geoError}</p>}

      {draft && (
        <section class="card site-form">
          <h3>{sites.some((s) => s.id === draft.id) ? 'Edit site' : 'New site'}</h3>
          <label>Name<input value={draft.name} placeholder="Dark site name" onInput={(e) => set({ name: (e.target as HTMLInputElement).value })} /></label>
          <div class="two">
            <label>Latitude<input type="number" inputMode="decimal" step="any" value={Number.isNaN(draft.lat) ? '' : draft.lat} placeholder="34.42" onInput={(e) => set({ lat: num(e), sky: null })} /></label>
            <label>Longitude<input type="number" inputMode="decimal" step="any" value={Number.isNaN(draft.lon) ? '' : draft.lon} placeholder="-119.89" onInput={(e) => set({ lon: num(e), sky: null })} /></label>
          </div>
          <div class="two">
            <label>Elevation (m)<input type="number" inputMode="numeric" value={draft.elevation} onInput={(e) => set({ elevation: num(e) || 0 })} /></label>
            <label>
              Time zone
              <select value={draft.tz} onChange={(e) => set({ tz: (e.target as HTMLSelectElement).value })}>
                {(zones.includes(draft.tz) ? zones : [draft.tz, ...zones]).map((z) => <option value={z}>{z}</option>)}
              </select>
            </label>
          </div>
          <div class="row-buttons">
            <button onClick={() => setMapOpen(true)}>🗺 Adjust on map</button>
            {!draft.sky && !skyBusy && Math.abs(draft.lat) <= 90 && Math.abs(draft.lon) <= 180 && (
              <button onClick={estimateSky}>Estimate light pollution</button>
            )}
          </div>
          <SkyBadge sky={draft.sky} loading={skyBusy} error={skyError} />
          <p class="hint">Times are shown in the site's time zone. Pick the zone of the site, not your phone, when planning a trip.</p>
          <div class="row-buttons">
            <button class="primary" disabled={!valid} onClick={() => { onSave({ ...draft, name: draft.name.trim() }); setDraft(null); }}>Save site</button>
            <button onClick={() => setDraft(null)}>Cancel</button>
            {sites.some((s) => s.id === draft.id) && sites.length > 1 && (
              <button class="danger" onClick={() => { onDelete(draft.id); setDraft(null); }}>Delete</button>
            )}
          </div>
        </section>
      )}
      {mapLoadError && <p class="error">The map could not load. It needs a connection the first time.</p>}
      {mapOpen && MapPicker && <MapPicker start={mapStart} sites={sites} onUse={fromMap} onClose={() => setMapOpen(false)} />}
    </Sheet>
  );
}

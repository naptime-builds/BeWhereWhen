import { useMemo, useState } from 'preact/hooks';
import type { Site } from '../engine/types';
import { deviceTimeZone } from '../engine/time';
import { newId } from '../state/store';
import { Sheet } from './Sheet';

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
        }));
      },
      (err) => {
        setLocating(false);
        setGeoError(err.code === err.PERMISSION_DENIED ? 'Location permission was denied.' : 'Could not get a location fix.');
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 },
    );
  };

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
              <span class="row-title">{s.name}</span>
              <span class="row-sub">
                {s.lat.toFixed(3)}°, {s.lon.toFixed(3)}° · {s.elevation} m · {s.tz}
              </span>
            </button>
            <button class="icon-btn" aria-label={`Edit ${s.name}`} onClick={() => setDraft({ ...s })}>✎</button>
          </li>
        ))}
      </ul>

      <div class="row-buttons">
        <button class="primary" onClick={locate} disabled={locating}>{locating ? 'Locating…' : '◎ Use my location'}</button>
        <button onClick={() => setDraft(blank())}>+ Add manually</button>
      </div>
      {geoError && <p class="error">{geoError}</p>}

      {draft && (
        <section class="card site-form">
          <h3>{sites.some((s) => s.id === draft.id) ? 'Edit site' : 'New site'}</h3>
          <label>Name<input value={draft.name} placeholder="Dark site name" onInput={(e) => set({ name: (e.target as HTMLInputElement).value })} /></label>
          <div class="two">
            <label>Latitude<input type="number" inputMode="decimal" step="any" value={Number.isNaN(draft.lat) ? '' : draft.lat} placeholder="34.42" onInput={(e) => set({ lat: num(e) })} /></label>
            <label>Longitude<input type="number" inputMode="decimal" step="any" value={Number.isNaN(draft.lon) ? '' : draft.lon} placeholder="-119.89" onInput={(e) => set({ lon: num(e) })} /></label>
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
    </Sheet>
  );
}

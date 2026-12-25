import { useEffect, useState } from 'preact/hooks';
import type { Limits, Site, Target } from '../engine/types';
import { CORE_TARGET } from '../engine/catalog';
import { DEFAULT_CAMERA, type CameraSettings } from '../engine/camera';
import { deviceTimeZone } from '../engine/time';

export interface Preset {
  id: string;
  label: string;
  hint: string;
  limits: Limits;
}

export const PRESETS: Preset[] = [
  {
    id: 'landscape',
    label: 'Milky Way landscape',
    hint: 'Astronomical dark, target just clearing the horizon, at most a thin moon.',
    limits: { sunMaxAlt: -18, objMinAlt: 3, moonMaxAlt: 0, moonMaxIllum: 0.1 },
  },
  {
    id: 'deep',
    label: 'Deep sky (broadband)',
    hint: 'Astronomical dark, target above 30° to cut through less air, moon down or a thin crescent.',
    limits: { sunMaxAlt: -18, objMinAlt: 30, moonMaxAlt: 0, moonMaxIllum: 0.1 },
  },
  {
    id: 'narrowband',
    label: 'Narrowband',
    hint: 'Nautical dark is enough and the moon is tolerated up to 60% lit.',
    limits: { sunMaxAlt: -12, objMinAlt: 30, moonMaxAlt: 0, moonMaxIllum: 0.6 },
  },
];

export const SPANS = [
  { days: 31, label: '1 mo' },
  { days: 92, label: '3 mo' },
  { days: 183, label: '6 mo' },
  { days: 366, label: '1 yr' },
];

export interface AppState {
  sites: Site[];
  siteId: string;
  target: Target;
  recentTargets: Target[];
  limits: Limits;
  presetId: string | null;
  /** null means "today" */
  startDate: string | null;
  spanDays: number;
  redMode: boolean;
  camera: CameraSettings;
}

const STORAGE_KEY = 'bewherewhen:v1';

function defaultState(): AppState {
  // The location the original desktop app was hard-coded to.
  const site: Site = {
    id: 'default',
    name: 'Santa Barbara, CA',
    lat: 34.4243,
    lon: -119.8932,
    elevation: 0,
    tz: 'America/Los_Angeles',
  };
  return {
    sites: [site],
    siteId: site.id,
    target: CORE_TARGET,
    recentTargets: [],
    limits: PRESETS[0].limits,
    presetId: PRESETS[0].id,
    startDate: null,
    spanDays: 92,
    redMode: false,
    camera: DEFAULT_CAMERA,
  };
}

function load(): AppState {
  const base = defaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...base, sites: [{ ...base.sites[0], tz: base.sites[0].tz || deviceTimeZone() }] };
    const saved = JSON.parse(raw) as Partial<AppState>;
    const merged = { ...base, ...saved, camera: { ...DEFAULT_CAMERA, ...saved.camera } };
    if (!merged.sites.length) merged.sites = base.sites;
    if (!merged.sites.some((s) => s.id === merged.siteId)) merged.siteId = merged.sites[0].id;
    return merged;
  } catch {
    return base;
  }
}

export function useAppState(): [AppState, (patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) => void] {
  const [state, setState] = useState<AppState>(load);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full or disabled: keep working in memory */
    }
  }, [state]);
  const update = (patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) =>
    setState((s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) }));
  return [state, update];
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10);
}

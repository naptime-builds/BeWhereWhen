import raw from '../data/catalog.json';
import type { PlanetName, Target } from './types';

type Row = [string, string[], string[], string, number, number, number | null, number | null, string];

export interface CatalogEntry {
  id: string;
  aliases: string[];
  names: string[];
  type: string;
  ra: number;
  dec: number;
  mag: number | null;
  size: number | null;
  constellation: string;
}

export const TYPE_LABELS: Record<string, string> = {
  G: 'Galaxy',
  GPair: 'Galaxy pair',
  GTrpl: 'Galaxy triplet',
  GGroup: 'Galaxy group',
  OCl: 'Open cluster',
  GCl: 'Globular cluster',
  'Cl+N': 'Cluster + nebula',
  HII: 'Emission nebula',
  EmN: 'Emission nebula',
  Neb: 'Nebula',
  RfN: 'Reflection nebula',
  PN: 'Planetary nebula',
  SNR: 'Supernova remnant',
  DrkN: 'Dark nebula',
  '*Ass': 'Asterism',
  '**': 'Double star',
};

export const CATALOG: CatalogEntry[] = (raw as Row[]).map(([id, aliases, names, type, ra, dec, mag, size, constellation]) => ({
  id,
  aliases,
  names,
  type,
  ra,
  dec,
  mag,
  size,
  constellation,
}));

export const PLANETS: PlanetName[] = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'];

export const CORE_TARGET: Target = { kind: 'core', id: 'core', name: 'Milky Way core' };

export function entryTarget(e: CatalogEntry): Target {
  return {
    kind: 'fixed',
    id: e.id,
    name: e.names[0] ? `${e.id} ${e.names[0]}` : e.id,
    subtitle: [TYPE_LABELS[e.type] ?? e.type, e.constellation, e.mag !== null ? `mag ${e.mag}` : null].filter(Boolean).join(' · '),
    ra: e.ra,
    dec: e.dec,
  };
}

export function planetTarget(p: PlanetName): Target {
  return { kind: 'planet', id: p.toLowerCase(), name: p, body: p };
}

// "m 31", "M031", "ngc224" and "NGC 224" should all match.
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b([a-z]+) ?0*(\d)/g, '$1$2')
    .trim();

const INDEX = CATALOG.map((e) => ({
  e,
  ids: [e.id, ...e.aliases].map(norm),
  names: e.names.map(norm),
}));

/** Ranked search over catalog ids, aliases and common names. */
export function searchCatalog(query: string, limit = 30): CatalogEntry[] {
  const q = norm(query);
  if (!q) return CATALOG.slice(0, limit);
  const scored: { e: CatalogEntry; score: number }[] = [];
  for (const { e, ids, names } of INDEX) {
    let score = 0;
    if (ids.includes(q)) score = 100;
    else if (ids.some((id) => id.startsWith(q))) score = 60;
    else if (names.some((n) => n.startsWith(q))) score = 50;
    else if (names.some((n) => n.split(' ').some((w) => w.startsWith(q)))) score = 40;
    else if (names.some((n) => n.includes(q))) score = 20;
    if (score) scored.push({ e, score: score - (e.mag ?? 15) / 100 });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.e);
}

/** Parses "5h35m17s" / "5:35:17" / "83.82" (degrees if no h) for RA, and "-5 23 28" / "-5.39" for Dec. */
export function parseRA(s: string): number | null {
  const t = s.trim().toLowerCase();
  if (!t) return null;
  const parts = t.split(/[hms:\s]+/).filter(Boolean).map(Number);
  if (parts.some(Number.isNaN)) return null;
  const sexagesimal = /[hms:\s]/.test(t);
  const value = sexagesimal ? parts[0] + (parts[1] ?? 0) / 60 + (parts[2] ?? 0) / 3600 : parts[0] / 15;
  return value >= 0 && value < 24 ? value : null;
}

export function parseDec(s: string): number | null {
  const t = s.trim();
  if (!t) return null;
  const sign = t.startsWith('-') || t.startsWith('−') ? -1 : 1;
  const parts = t.replace(/^[+\-−]/, '').split(/[°d'′m"″s:\s]+/).filter(Boolean).map(Number);
  if (!parts.length || parts.some(Number.isNaN)) return null;
  const value = sign * (parts[0] + (parts[1] ?? 0) / 60 + (parts[2] ?? 0) / 3600);
  return Math.abs(value) <= 90 ? value : null;
}

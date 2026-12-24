// Builds src/data/catalog.json from the OpenNGC database (CC-BY-SA-4.0,
// https://github.com/mattiaverga/OpenNGC, credits: Mattia Verga).
//
// Usage: node scripts/build-catalog.mjs <path/to/NGC.csv> <path/to/addendum.csv>
//
// Keeps every Messier object, every object with a common name, and anything
// brighter than about magnitude 10. The output is a compact array of rows:
// [id, aliases[], commonNames[], type, raHours, decDeg, mag|null, sizeArcmin|null, constellation]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const [ngcPath, addendumPath] = process.argv.slice(2);
if (!ngcPath || !addendumPath) {
  console.error('usage: node scripts/build-catalog.mjs NGC.csv addendum.csv');
  process.exit(1);
}

// Nebulae are kept whatever their magnitude (OpenNGC often has none for them).
const NEBULA_TYPES = new Set(['HII', 'Neb', 'EmN', 'RfN', 'SNR', 'Cl+N', 'PN', 'DrkN']);

// Popular astrophotography nicknames OpenNGC does not carry. Listing an
// object here also forces it into the catalog.
const EXTRA_NAMES = {
  'IC 1805': ['Heart Nebula'],
  'IC 1848': ['Soul Nebula'],
  'NGC 281': ['Pacman Nebula'],
  'NGC 2359': ["Thor's Helmet"],
  'NGC 6334': ["Cat's Paw Nebula"],
  'IC 1396': ["Elephant's Trunk Nebula"],
  'IC 63': ['Ghost of Cassiopeia'],
  'IC 2177': ['Seagull Nebula'],
  'NGC 7380': ['Wizard Nebula'],
  'NGC 891': ['Silver Sliver Galaxy'],
  'NGC 2403': [],
  'IC 434': ['Horsehead Nebula region'],
  'NGC 2237': ['Rosette Nebula'],
  'NGC 253': ['Sculptor Galaxy'],
  'IC 4628': ['Prawn Nebula'],
};

const SKIP_TYPES = new Set(['Dup', 'NonEx', '*', 'Other', 'Nova']);
const PREFIXES = [
  ['NGC', 'NGC '], ['IC', 'IC '], ['Mel', 'Melotte '], ['Cl', 'Collinder '],
  ['HCG', 'HCG '], ['ESO', 'ESO '], ['PGC', 'PGC '], ['UGC', 'UGC '],
  ['MWSC', 'MWSC '], ['B', 'Barnard '], ['C', 'Caldwell '], ['H', 'Harvard '], ['M', 'M'],
];

function prettyName(raw) {
  for (const [p, out] of PREFIXES) {
    if (raw.startsWith(p) && /^[0-9]/.test(raw.slice(p.length))) {
      const rest = raw.slice(p.length);
      // Keep ESO-style "056-115" as is; otherwise drop leading zeros.
      const num = rest.split('-').map((part) => part.replace(/^0+(?=\d)/, '')).join('-');
      return out + num;
    }
  }
  return raw;
}

function parseRA(s) {
  const [h, m, sec] = s.split(':').map(Number);
  return h + m / 60 + sec / 3600;
}

function parseDec(s) {
  const sign = s.startsWith('-') ? -1 : 1;
  const [d, m, sec] = s.replace(/^[+-]/, '').split(':').map(Number);
  return sign * (d + m / 60 + sec / 3600);
}

const num = (s) => (s === undefined || s === '' ? null : Number(s));
const round = (x, n) => Math.round(x * 10 ** n) / 10 ** n;

function readRows(path) {
  const lines = readFileSync(path, 'utf8').split(/\r?\n/).filter(Boolean);
  const header = lines[0].split(';');
  return lines.slice(1).map((line) => {
    const cells = line.split(';');
    return Object.fromEntries(header.map((h, i) => [h, cells[i] ?? '']));
  });
}

const rows = [...readRows(ngcPath), ...readRows(addendumPath)];
const out = [];
for (const r of rows) {
  if (!r.RA || !r.Dec) continue;
  const messier = r.M ? `M${Number(r.M)}` : null;
  if (SKIP_TYPES.has(r.Type) && !messier) continue;
  if (r.Type === 'Dup') continue;
  const pretty = prettyName(r.Name);
  const extra = EXTRA_NAMES[pretty];
  const common = r['Common names'] ? r['Common names'].split(',').map((s) => s.trim()).filter(Boolean) : [];
  if (extra) for (const n of extra) if (!common.includes(n)) common.unshift(n);
  const v = num(r['V-Mag']);
  const b = num(r['B-Mag']);
  const mag = v ?? b;
  const bright = (v !== null && v <= 10) || (v === null && b !== null && b <= 10.5);
  if (!messier && common.length === 0 && !bright && !extra && !NEBULA_TYPES.has(r.Type)) continue;

  const aliases = new Set();
  if (pretty !== messier) aliases.add(pretty);
  if (r.NGC) for (const n of r.NGC.split(',')) aliases.add(`NGC ${Number(n)}`);
  if (r.IC) for (const n of r.IC.split(',')) aliases.add(`IC ${Number(n)}`);
  const id = messier ?? pretty;
  aliases.delete(id);

  out.push([
    id,
    [...aliases],
    common,
    r.Type,
    round(parseRA(r.RA), 5),
    round(parseDec(r.Dec), 4),
    mag === null ? null : round(mag, 1),
    num(r.MajAx) === null ? null : round(num(r.MajAx), 1),
    r.Const,
  ]);
}

// Messier first in numeric order, then everything else by brightness.
const mNum = (id) => (/^M\d+$/.test(id) ? Number(id.slice(1)) : Infinity);
out.sort((a, b) => mNum(a[0]) - mNum(b[0]) || (a[6] ?? 99) - (b[6] ?? 99));

const here = dirname(fileURLToPath(import.meta.url));
const dest = join(here, '..', 'src', 'data', 'catalog.json');
writeFileSync(dest, JSON.stringify(out));
const messierCount = out.filter((r) => /^M\d+$/.test(r[0])).length;
console.log(`wrote ${out.length} objects (${messierCount} Messier) to ${dest}`);

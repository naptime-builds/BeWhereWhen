// Refits the light-pollution model constants in src/engine/lightPollution.ts.
//
// Usage (Node 22+):  node --experimental-strip-types scripts/calibrate-sky.mts
//
// Downloads NASA GIBS VIIRS Black Marble tiles around each reference site
// (cached in .sky-cache/), then grid-searches floor, gamma, falloff exponent
// and radius, fitting the scale by least squares on the estimated sky
// brightness. Reference values are approximate zenith SQM readings from
// published measurements and the World Atlas of artificial sky brightness;
// they carry roughly ±0.3 mag of uncertainty themselves.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { loadGrid, sqmFromRatio, MODEL, NIGHT_LIGHTS_TILES } from '../src/engine/lightPollution.ts';

const dir = new URL('../.sky-cache/', import.meta.url).pathname;
mkdirSync(dir, { recursive: true });
const loader = async (z: number, x: number, y: number) => {
  const f = `${dir}${z}_${x}_${y}.png`;
  if (!existsSync(f)) {
    const url = NIGHT_LIGHTS_TILES.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y));
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    writeFileSync(f, Buffer.from(await res.arrayBuffer()));
  }
  const png = PNG.sync.read(readFileSync(f));
  return { width: png.width, height: png.height, data: png.data } as unknown as ImageData;
};

// name, lat, lon, approximate zenith SQM (mag/arcsec²)
const SITES: [string, number, number, number][] = [
  ['Natural Bridges NM, UT', 37.601, -110.007, 21.95],
  ['Big Bend Chisos Basin, TX', 29.27, -103.3, 21.9],
  ['Death Valley Badwater, CA', 36.23, -116.77, 21.85],
  ['Mauna Kea summit, HI', 19.82, -155.47, 21.9],
  ['Atacama (Paranal area)', -24.627, -70.404, 21.95],
  ['Cherry Springs SP, PA', 41.663, -77.823, 21.75],
  ['Joshua Tree Cottonwood, CA', 33.748, -115.82, 21.55],
  ['Borrego Springs, CA', 33.256, -116.375, 21.35],
  ['Kitt Peak, AZ', 31.958, -111.6, 21.55],
  ['Mt Pinos, CA', 34.813, -119.145, 21.3],
  ['Solvang, CA', 34.596, -120.137, 20.6],
  ['Ojai, CA', 34.448, -119.243, 20.3],
  ['Flagstaff Lowell Obs, AZ', 35.203, -111.665, 20.6],
  ['Goleta, CA', 34.435, -119.86, 19.7],
  ['Santa Barbara downtown, CA', 34.42, -119.698, 19.1],
  ['Thousand Oaks, CA', 34.17, -118.84, 19.0],
  ['Pasadena, CA', 34.147, -118.144, 18.3],
  ['Los Angeles downtown, CA', 34.05, -118.25, 17.7],
  ['Phoenix downtown, AZ', 33.448, -112.074, 17.9],
  ['Chicago Loop, IL', 41.88, -87.63, 17.4],
  ['London centre, UK', 51.507, -0.128, 17.6],
  ['Tucson downtown, AZ', 32.222, -110.975, 18.6],
  ['Bend, OR', 44.058, -121.315, 19.9],
  ['Rural Kansas (Hays area)', 38.6, -99.6, 21.3],
  ['Madrid centre, ES', 40.417, -3.704, 17.5],
];
const MAXR = 400, LUM = 64, RINGS = 120;
const ringOf = (d: number) => Math.min(RINGS - 1, Math.floor(Math.log(Math.max(d, 0.5) / 0.5) / Math.log(MAXR / 0.5) * RINGS));
const ringD = (k: number) => 0.5 * (MAXR / 0.5) ** ((k + 0.5) / RINGS);
// Histogram: per site, area-weighted counts in (lum bin, ring) plus each ring's max distance.
const hists = [];
for (const [name, lat, lon, ref] of SITES) {
  const g = await loadGrid(lat, lon, loader, { ...MODEL, floor: -1, gamma: 1, radiusKm: MAXR });
  const h = new Float64Array(LUM * RINGS);
  const area = g.pxKm * g.pxKm;
  for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) {
    const lum = g.data[j * g.w + i] * 2 - 1;
    const d = Math.hypot((i + 0.5 - g.cx) * g.pxKm, (j + 0.5 - g.cy) * g.pxKm);
    if (d > MAXR) continue;
    h[Math.min(LUM - 1, Math.floor(lum * LUM)) * RINGS + ringOf(d)] += area;
  }
  hists.push({ name, ref, h });
}
function S(h: Float64Array, floor: number, gamma: number, p: number, R: number) {
  let s = 0;
  for (let b = 0; b < LUM; b++) {
    const lum = (b + 0.5) / LUM;
    if (lum <= floor) continue;
    const e = ((lum - floor) / (1 - floor)) ** gamma;
    for (let k = 0; k < RINGS; k++) {
      const a = h[b * RINGS + k];
      if (!a) continue;
      const d = ringD(k);
      if (d > R) break;
      s += e * a * Math.max(d, 1) ** -p;
    }
  }
  return s;
}
let top: any = { err: Infinity };
for (const floor of [0, 0.02, 0.04, 0.06, 0.08, 0.1, 0.12, 0.15])
 for (const gamma of [1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5])
  for (const p of [1.4, 1.6, 1.8, 2.0, 2.2, 2.4, 2.6])
   for (const R of [100, 150, 250, 400]) {
    const vals = hists.map((x) => S(x.h, floor, gamma, p, R));
    for (let ls = -6; ls <= 6; ls += 0.02) {
      const sc = 10 ** ls; let err = 0;
      for (let i = 0; i < hists.length; i++) err += (sqmFromRatio(vals[i] * sc) - hists[i].ref) ** 2;
      if (err < top.err) top = { err, floor, gamma, p, R, sc, vals };
    }
   }
console.log(`best floor=${top.floor} gamma=${top.gamma} exponent=${top.p} radius=${top.R} scale=${top.sc.toPrecision(4)} rms=${Math.sqrt(top.err / hists.length).toFixed(2)}`);
for (let i = 0; i < hists.length; i++) {
  const est = sqmFromRatio(top.vals[i] * top.sc);
  console.log(`${hists[i].name.padEnd(28)} ref ${hists[i].ref.toFixed(2)} est ${est.toFixed(2)} diff ${(est - hists[i].ref).toFixed(2)}`);
}

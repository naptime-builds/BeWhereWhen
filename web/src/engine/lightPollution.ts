// Rough artificial sky brightness from NASA's VIIRS "Black Marble" night-lights
// imagery (public domain, served by NASA GIBS).
//
// Method: light emitted within MODEL.radiusKm of the site is summed with a
// distance falloff of d^-exponent (after Walker's law), giving artificial sky brightness
// relative to the natural sky. That ratio converts to an approximate zenith
// sky brightness in mag/arcsec² (what an SQM meter reads) and a Bortle class.
// The imagery is a visual composite rather than calibrated radiance, so the
// result is an estimate, typically good to about one Bortle class.

export const NIGHT_LIGHTS_TILES =
  'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png';

export const LP_ZOOM = 7;
const TILE = 256;
const EARTH_KM = 40075.016;

/** Natural zenith sky brightness with no light pollution (mag/arcsec²). */
export const NATURAL_SQM = 22.0;

/**
 * Model constants, fitted by scripts/calibrate-sky.mts against 25 reference
 * sites with published zenith sky brightness (Bortle 1 deserts to city
 * centres). The fit's RMS error is about 0.3 mag/arcsec².
 */
export const MODEL = {
  /** Pixel brightness at or below this is treated as unlit ground. */
  floor: 0.04,
  /** Converts the image's display stretch back towards linear radiance. */
  gamma: 4,
  /** Scales the weighted sum to (artificial / natural) sky brightness. */
  scale: 1.514,
  /** Distance (km) below which falloff stops growing, to avoid the singularity at the site. */
  nearKm: 1.0,
  /** Brightness falls off as distance^-exponent (Walker's law gives 2.5; the fit prefers a gentler 1.8). */
  exponent: 1.8,
  /** Light beyond this distance is ignored. */
  radiusKm: 150,
};

export type Model = typeof MODEL;

export interface LightGrid {
  /** Per-pixel emission proxy, 0..1, row-major. */
  data: Float32Array;
  w: number;
  h: number;
  /** Site position within the grid, in pixels. */
  cx: number;
  cy: number;
  /** Ground size of one pixel, km. */
  pxKm: number;
}

export interface SkyEstimate {
  /** Approximate zenith sky brightness, mag/arcsec². */
  sqm: number;
  bortle: number;
  /** Artificial sky brightness as a multiple of the natural sky. */
  ratio: number;
}

/** Global Web Mercator pixel coordinates at zoom z. */
export function lonLatToPixel(lat: number, lon: number, z: number): { x: number; y: number } {
  const n = TILE * 2 ** z;
  const phi = (Math.max(-85.05, Math.min(85.05, lat)) * Math.PI) / 180;
  return {
    x: ((lon + 180) / 360) * n,
    y: ((1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2) * n,
  };
}

export function pixelKm(lat: number, z: number): number {
  return (EARTH_KM * Math.cos((lat * Math.PI) / 180)) / (TILE * 2 ** z);
}

/** Display brightness (0..1) of a night-lights pixel -> emission proxy. */
export function emission(lum: number, model: Model = MODEL): number {
  if (lum <= model.floor) return 0;
  return ((lum - model.floor) / (1 - model.floor)) ** model.gamma;
}

/** Artificial / natural zenith sky brightness at the grid's site. */
export function brightnessRatio(grid: LightGrid, model: Model = MODEL): number {
  const r2 = model.radiusKm * model.radiusKm;
  const area = grid.pxKm * grid.pxKm;
  let sum = 0;
  for (let j = 0; j < grid.h; j++) {
    const dy = (j + 0.5 - grid.cy) * grid.pxKm;
    for (let i = 0; i < grid.w; i++) {
      const e = grid.data[j * grid.w + i];
      if (e === 0) continue;
      const dx = (i + 0.5 - grid.cx) * grid.pxKm;
      const d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      const d = Math.max(Math.sqrt(d2), model.nearKm);
      sum += e * area * d ** -model.exponent;
    }
  }
  return sum * model.scale;
}

export function sqmFromRatio(ratio: number): number {
  return NATURAL_SQM - 2.5 * Math.log10(1 + ratio);
}

/** Bortle class from zenith sky brightness, using the commonly quoted SQM ranges. */
export function bortleFromSqm(sqm: number): number {
  if (sqm >= 21.99) return 1;
  if (sqm >= 21.89) return 2;
  if (sqm >= 21.69) return 3;
  if (sqm >= 20.49) return 4;
  if (sqm >= 19.5) return 5;
  if (sqm >= 18.94) return 6;
  if (sqm >= 18.38) return 7;
  if (sqm >= 18.0) return 8;
  return 9;
}

export const BORTLE_LABELS: Record<number, string> = {
  1: 'Excellent dark site',
  2: 'Truly dark site',
  3: 'Rural sky',
  4: 'Rural / suburban transition',
  5: 'Suburban sky',
  6: 'Bright suburban sky',
  7: 'Suburban / urban transition',
  8: 'City sky',
  9: 'Inner-city sky',
};

export function estimateFromGrid(grid: LightGrid, model: Model = MODEL): SkyEstimate {
  const ratio = brightnessRatio(grid, model);
  const sqm = sqmFromRatio(ratio);
  return { sqm, bortle: bortleFromSqm(sqm), ratio };
}

export type TileLoader = (z: number, x: number, y: number) => Promise<ImageData | null>;

/** Loads a tile through fetch and a canvas. Needs CORS, which NASA GIBS allows. */
export const browserTileLoader: TileLoader = async (z, x, y) => {
  const url = NIGHT_LIGHTS_TILES.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y));
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok) return null;
  const bitmap = await createImageBitmap(await res.blob());
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0);
  return ctx.getImageData(0, 0, bitmap.width, bitmap.height);
};

/** Builds the emission grid around a site from night-lights tiles. */
export async function loadGrid(lat: number, lon: number, load: TileLoader = browserTileLoader, model: Model = MODEL): Promise<LightGrid> {
  const z = LP_ZOOM;
  const pxKm = pixelKm(lat, z);
  const radiusPx = Math.ceil(model.radiusKm / pxKm);
  const c = lonLatToPixel(lat, lon, z);
  const x0 = Math.floor(c.x) - radiusPx;
  const y0 = Math.floor(c.y) - radiusPx;
  const w = 2 * radiusPx + 1;
  const h = 2 * radiusPx + 1;
  const n = 2 ** z;
  const data = new Float32Array(w * h);

  const tx0 = Math.floor(x0 / TILE);
  const tx1 = Math.floor((x0 + w - 1) / TILE);
  const ty0 = Math.max(0, Math.floor(y0 / TILE));
  const ty1 = Math.min(n - 1, Math.floor((y0 + h - 1) / TILE));
  const jobs: Promise<void>[] = [];
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      const wrapped = ((tx % n) + n) % n;
      jobs.push(
        load(z, wrapped, ty).then((img) => {
          if (!img) return;
          for (let py = 0; py < img.height; py++) {
            const gy = ty * TILE + py - y0;
            if (gy < 0 || gy >= h) continue;
            for (let px = 0; px < img.width; px++) {
              const gx = tx * TILE + px - x0;
              if (gx < 0 || gx >= w) continue;
              const k = (py * img.width + px) * 4;
              const lum = (0.2126 * img.data[k] + 0.7152 * img.data[k + 1] + 0.0722 * img.data[k + 2]) / 255;
              data[gy * w + gx] = emission(lum, model);
            }
          }
        }),
      );
    }
  }
  await Promise.all(jobs);
  return { data, w, h, cx: c.x - x0, cy: c.y - y0, pxKm };
}

export async function estimateSkyBrightness(lat: number, lon: number, load: TileLoader = browserTileLoader): Promise<SkyEstimate> {
  return estimateFromGrid(await loadGrid(lat, lon, load));
}

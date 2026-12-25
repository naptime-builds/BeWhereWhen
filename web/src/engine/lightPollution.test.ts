import { describe, expect, it } from 'vitest';
import { MODEL, bortleFromSqm, emission, estimateFromGrid, lonLatToPixel, pixelKm, sqmFromRatio, type LightGrid } from './lightPollution';

/** A synthetic emission grid with one square "town" of given brightness at a distance east of the site. */
function gridWithTown(distanceKm: number, sizePx: number, value: number): LightGrid {
  const pxKm = 1;
  // Big enough to hold the town even beyond the model radius.
  const r = Math.max(MODEL.radiusKm, Math.ceil(distanceKm + sizePx));
  const w = 2 * r + 1;
  const data = new Float32Array(w * w);
  const cx = r + 0.5;
  const cy = r + 0.5;
  const tx = Math.round(cx + distanceKm);
  for (let j = 0; j < sizePx; j++) for (let i = 0; i < sizePx; i++) data[(r - (sizePx >> 1) + j) * w + tx - (sizePx >> 1) + i] = value;
  return { data, w, h: w, cx, cy, pxKm };
}

describe('light pollution model', () => {
  it('maps sky brightness to Bortle classes', () => {
    expect(bortleFromSqm(22.0)).toBe(1);
    expect(bortleFromSqm(21.8)).toBe(3);
    expect(bortleFromSqm(21.0)).toBe(4);
    expect(bortleFromSqm(19.8)).toBe(5);
    expect(bortleFromSqm(19.2)).toBe(6);
    expect(bortleFromSqm(18.5)).toBe(7);
    expect(bortleFromSqm(18.1)).toBe(8);
    expect(bortleFromSqm(17.5)).toBe(9);
  });

  it('converts brightness ratios to SQM', () => {
    expect(sqmFromRatio(0)).toBeCloseTo(22.0, 5);
    expect(sqmFromRatio(9)).toBeCloseTo(19.5, 5); // 10x natural = 2.5 mag brighter
  });

  it('treats the unlit ground tint as no light', () => {
    expect(emission(0)).toBe(0);
    expect(emission(MODEL.floor)).toBe(0);
    expect(emission(1)).toBeCloseTo(1, 5);
  });

  it('gives a pristine sky with no lights around', () => {
    const e = estimateFromGrid(gridWithTown(50, 0, 1));
    expect(e.sqm).toBeCloseTo(22.0, 5);
    expect(e.bortle).toBe(1);
  });

  it('brightens the sky as a town gets closer or bigger', () => {
    const far = estimateFromGrid(gridWithTown(80, 10, 1)).sqm;
    const near = estimateFromGrid(gridWithTown(20, 10, 1)).sqm;
    const big = estimateFromGrid(gridWithTown(20, 30, 1)).sqm;
    expect(near).toBeLessThan(far);
    expect(big).toBeLessThan(near);
    // Beyond the model radius a town has no effect.
    expect(estimateFromGrid(gridWithTown(MODEL.radiusKm + 20, 10, 1)).sqm).toBeCloseTo(22.0, 5);
  });

  it('projects coordinates onto Web Mercator tiles', () => {
    const p = lonLatToPixel(0, 0, 1);
    expect(p.x).toBeCloseTo(256, 5);
    expect(p.y).toBeCloseTo(256, 5);
    expect(pixelKm(0, 0)).toBeCloseTo(156.5, 0);
  });
});

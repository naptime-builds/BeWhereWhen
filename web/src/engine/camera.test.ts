import { describe, expect, it } from 'vitest';
import * as A from 'astronomy-engine';
import { DEFAULT_CAMERA, cameraFov, fovDeg, frameCheck, frameOffset, moonInFrame, separation } from './camera';
import { summarizeNight } from './night';
import { zonedToUtc } from './time';
import type { Limits, Site, Target } from './types';

const SB: Site = { id: 'sb', name: 'Santa Barbara', lat: 34.4243, lon: -119.8932, elevation: 0, tz: 'America/Los_Angeles' };

describe('field of view', () => {
  it('matches known lens figures', () => {
    expect(fovDeg(36, 24)).toBeCloseTo(73.74, 1);
    expect(fovDeg(24, 24)).toBeCloseTo(53.13, 1);
    const fov = cameraFov({ ...DEFAULT_CAMERA, focalMm: 50 });
    expect(fov.h).toBeCloseTo(39.6, 1);
    expect(fov.v).toBeCloseTo(27.0, 1);
    expect(fov.d).toBeCloseTo(46.8, 1);
  });
  it('swaps axes in portrait', () => {
    const fov = cameraFov({ ...DEFAULT_CAMERA, focalMm: 50, orientation: 'portrait' });
    expect(fov.h).toBeCloseTo(27.0, 1);
    expect(fov.v).toBeCloseTo(39.6, 1);
  });
  it('is off unless enabled', () => {
    expect(frameCheck(DEFAULT_CAMERA)).toBeNull();
    expect(frameCheck({ ...DEFAULT_CAMERA, enabled: true })).not.toBeNull();
  });
});

describe('frame geometry', () => {
  it('puts higher points up and larger azimuths to the right', () => {
    const up = frameOffset(0, 180, 10, 180)!;
    expect(up.x).toBeCloseTo(0, 5);
    expect(up.y).toBeCloseTo(10, 5);
    const right = frameOffset(0, 180, 0, 200)!;
    expect(right.x).toBeCloseTo(20, 5);
    expect(right.y).toBeCloseTo(0, 5);
    expect(frameOffset(0, 180, 0, 0)).toBeNull();
  });
  it('measures separation', () => {
    expect(separation(0, 0, 0, 90)).toBeCloseTo(90, 5);
    expect(separation(45, 10, 45, 10)).toBeCloseTo(0, 5);
  });
  it('applies the frame and its clearance', () => {
    // 24 mm on full frame: 73.7° x 53.1°, so half-width 36.9°; plus 10° clearance.
    const frame = frameCheck({ ...DEFAULT_CAMERA, enabled: true, focalMm: 24, marginDeg: 10 })!;
    expect(moonInFrame(20, 180, 20, 180, frame)).toBe(true);
    expect(moonInFrame(0, 180, 0, 225, frame)).toBe(true); // 45° right: inside the clearance
    expect(moonInFrame(0, 180, 0, 230, frame)).toBe(false); // 50° right: clear
    expect(moonInFrame(0, 180, 35, 180, frame)).toBe(true); // 35° up: within 26.6° + 10°
    expect(moonInFrame(0, 180, 40, 180, frame)).toBe(false);
    expect(moonInFrame(20, 180, -5, 180, frame)).toBe(false); // moon below the horizon
    expect(moonInFrame(20, 180, 20, 0, frame)).toBe(false); // behind the camera
  });
});

describe('night evaluation with a camera', () => {
  it('loses the night when the camera points at the moon', () => {
    // Aim at where the full moon sits at midnight on 2026-11-24.
    const midnight = A.MakeTime(new Date(zonedToUtc('2026-11-25', 0, 0, SB.tz)));
    const eq = A.Equator(A.Body.Moon, midnight, new A.Observer(SB.lat, SB.lon, 0), false, true);
    const target: Target = { kind: 'fixed', id: 'at-moon', name: 'At the moon', ra: eq.ra, dec: eq.dec };
    const base: Limits = { sunMaxAlt: -18, objMinAlt: 10, moonMaxAlt: 0, moonMaxIllum: 1 };
    const without = summarizeNight('2026-11-24', SB, target, base);
    const withCam = summarizeNight('2026-11-24', SB, target, {
      ...base,
      frame: frameCheck({ ...DEFAULT_CAMERA, enabled: true, focalMm: 50 })!,
    });
    expect(without.hours).toBeGreaterThan(5);
    expect(withCam.hours).toBe(0);
    expect(withCam.moonInFrameHours).toBeCloseTo(without.hours, 5);
  });

  it('keeps the night when the moon is far from a long-lens frame', () => {
    // M31 vs a full moon far away in the sky, shot at 400 mm.
    const target: Target = { kind: 'fixed', id: 'M31', name: 'M31', ra: 0.71232, dec: 41.2691 };
    const base: Limits = { sunMaxAlt: -18, objMinAlt: 20, moonMaxAlt: 0, moonMaxIllum: 1 };
    const tele = summarizeNight('2026-11-24', SB, target, {
      ...base,
      frame: frameCheck({ ...DEFAULT_CAMERA, enabled: true, focalMm: 400 })!,
    });
    expect(tele.hours).toBeCloseTo(summarizeNight('2026-11-24', SB, target, base).hours, 5);
    expect(tele.moonInFrameHours).toBe(0);
  });
});

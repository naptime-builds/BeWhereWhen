import * as A from 'astronomy-engine';
import type { Limits, NightDetail, NightSummary, Sample, Site, Span, Target } from './types';
import { addDays, zonedToUtc } from './time';
import { GALACTIC_CENTER, galacticToEquatorial } from './galactic';
import { moonInFrame } from './camera';

const PLANETS: Record<string, A.Body> = {
  Mercury: A.Body.Mercury,
  Venus: A.Body.Venus,
  Mars: A.Body.Mars,
  Jupiter: A.Body.Jupiter,
  Saturn: A.Body.Saturn,
  Uranus: A.Body.Uranus,
  Neptune: A.Body.Neptune,
};

/** The astronomy-engine body that represents `target` (fixed objects use Star1). */
export function targetBody(target: Target): A.Body {
  if (target.kind === 'planet') return PLANETS[target.body];
  const { ra, dec } = target.kind === 'core' ? GALACTIC_CENTER : target;
  // Distance only affects parallax, which is negligible for anything this far.
  A.DefineStar(A.Body.Star1, ra, dec, 1000);
  return A.Body.Star1;
}

function observer(site: Site): A.Observer {
  return new A.Observer(site.lat, site.lon, site.elevation);
}

function altAz(time: A.AstroTime, obs: A.Observer, ra: number, dec: number): [number, number] {
  const h = A.Horizon(time, obs, ra, dec, 'normal');
  return [h.altitude, h.azimuth];
}

function bodyAltAz(body: A.Body, time: A.AstroTime, obs: A.Observer): [number, number] {
  const eq = A.Equator(body, time, obs, true, true);
  return altAz(time, obs, eq.ra, eq.dec);
}

/** Angle (0-90 deg) between the horizon and the line from p to q on the sky. 90 = vertical. */
function tiltBetween(p: [number, number], q: [number, number]): number {
  const DEG = Math.PI / 180;
  let dAz = q[1] - p[1];
  if (dAz > 180) dAz -= 360;
  if (dAz < -180) dAz += 360;
  const dx = dAz * Math.cos(((p[0] + q[0]) / 2) * DEG);
  const dy = q[0] - p[0];
  const angle = Math.abs(Math.atan2(dy, dx)) / DEG;
  return angle > 90 ? 180 - angle : angle;
}

interface NightOptions {
  stepMinutes: number;
  detail: boolean;
}

/**
 * Evaluates one night, from local noon on `date` to local noon the next day.
 * A moment counts when the sun is below `sunMaxAlt`, the object is at or above
 * `objMinAlt`, and the moon is either below `moonMaxAlt` or faint enough
 * (illuminated fraction <= `moonMaxIllum`) to ignore.
 */
function evaluateNight(date: string, site: Site, target: Target, limits: Limits, opts: NightOptions): NightDetail {
  const obs = observer(site);
  const start = zonedToUtc(date, 12, 0, site.tz);
  const end = zonedToUtc(addDays(date, 1), 12, 0, site.tz);
  const midnight = A.MakeTime(new Date(zonedToUtc(addDays(date, 1), 0, 0, site.tz)));

  const moonIllum = A.Illumination(A.Body.Moon, midnight).phase_fraction;
  const moonPhase = A.MoonPhase(midnight);
  const moonIgnorable = moonIllum <= limits.moonMaxIllum;
  const frame = limits.frame ?? null;

  // A target barely moves against the stars over one night (planets included),
  // so its apparent RA/Dec is computed once, at midnight.
  const body = targetBody(target);
  const eq = A.Equator(body, midnight, obs, true, true);

  // Two points on the galactic plane either side of the core give the band's tilt.
  let bandA: A.EquatorialCoordinates | null = null;
  let bandB: A.EquatorialCoordinates | null = null;
  if (opts.detail && target.kind === 'core') {
    const a = galacticToEquatorial(-4, 0);
    const b = galacticToEquatorial(4, 0);
    A.DefineStar(A.Body.Star2, a.ra, a.dec, 1000);
    A.DefineStar(A.Body.Star3, b.ra, b.dec, 1000);
    bandA = A.Equator(A.Body.Star2, midnight, obs, true, true);
    bandB = A.Equator(A.Body.Star3, midnight, obs, true, true);
  }

  const step = opts.stepMinutes * 60000;
  const n = Math.round((end - start) / step);
  const samples: Sample[] = [];
  const bandTilt: (number | null)[] = [];
  const windows: Span[] = [];
  let goodCount = 0;
  let frameLostCount = 0;
  let darkCount = 0;
  let darkStart: number | null = null;
  let darkEnd: number | null = null;
  let bestAlt: number | null = null;

  for (let i = 0; i < n; i++) {
    // Each sample stands for the interval [t, t + step], measured at its middle.
    const t = start + i * step;
    const mid = t + step / 2;
    const time = A.MakeTime(new Date(mid));
    const [sunAlt] = bodyAltAz(A.Body.Sun, time, obs);
    const dark = sunAlt < limits.sunMaxAlt;
    if (!dark && !opts.detail) continue;

    let moonAlt = NaN;
    let moonAz = NaN;
    if (opts.detail || !moonIgnorable || frame) [moonAlt, moonAz] = bodyAltAz(A.Body.Moon, time, obs);
    const [objAlt, objAz] = altAz(time, obs, eq.ra, eq.dec);

    const moonOk = moonIgnorable || moonAlt <= limits.moonMaxAlt;
    const inFrame = frame !== null && moonInFrame(objAlt, objAz, moonAlt, moonAz, frame);
    const highEnough = objAlt >= limits.objMinAlt;
    const good = dark && moonOk && !inFrame && highEnough;
    if (dark && moonOk && highEnough && inFrame) frameLostCount++;

    if (dark) {
      darkCount++;
      darkStart ??= t;
      darkEnd = t + step;
      bestAlt = bestAlt === null ? objAlt : Math.max(bestAlt, objAlt);
    }
    if (good) {
      goodCount++;
      const last = windows[windows.length - 1];
      if (last && last.end === t) last.end = t + step;
      else windows.push({ start: t, end: t + step });
    }
    if (opts.detail) {
      samples.push({ t: mid, sunAlt, moonAlt, moonAz, objAlt, objAz, moonInFrame: inFrame, good });
      if (bandA && bandB) {
        const pa = altAz(time, obs, bandA.ra, bandA.dec);
        const pb = altAz(time, obs, bandB.ra, bandB.dec);
        bandTilt.push(objAlt > -2 ? tiltBetween(pa, pb) : null);
      }
    }
  }

  return {
    date,
    hours: (goodCount * opts.stepMinutes) / 60,
    darkHours: (darkCount * opts.stepMinutes) / 60,
    moonIllum,
    moonPhase,
    windows,
    bestAlt,
    moonInFrameHours: (frameLostCount * opts.stepMinutes) / 60,
    samples,
    start,
    end,
    dark: darkStart !== null && darkEnd !== null ? { start: darkStart, end: darkEnd } : null,
    bandTilt: bandA ? bandTilt : undefined,
  };
}

/** Fast per-night summary for the calendar. */
export function summarizeNight(date: string, site: Site, target: Target, limits: Limits, stepMinutes = 10): NightSummary {
  const { samples: _s, start: _a, end: _b, dark: _d, bandTilt: _t, ...summary } = evaluateNight(date, site, target, limits, {
    stepMinutes,
    detail: false,
  });
  return summary;
}

/** Full sample-by-sample detail of one night, for charts. */
export function nightDetail(date: string, site: Site, target: Target, limits: Limits, stepMinutes = 5): NightDetail {
  return evaluateNight(date, site, target, limits, { stepMinutes, detail: true });
}

export interface SkyEvent {
  t: number;
  label: string;
  kind: 'sun' | 'moon' | 'object';
  /** Azimuth in degrees where it applies (rise/set/transit). */
  az?: number;
  alt?: number;
}

/** Exact sun, moon and object events between local noon and the next noon. */
export function nightEvents(date: string, site: Site, target: Target, limits: Limits): SkyEvent[] {
  const obs = observer(site);
  const start = zonedToUtc(date, 12, 0, site.tz);
  const end = zonedToUtc(addDays(date, 1), 12, 0, site.tz);
  const t0 = A.MakeTime(new Date(start));
  const span = (end - start) / 86400000;
  const events: SkyEvent[] = [];

  const add = (time: A.AstroTime | null, label: string, kind: SkyEvent['kind'], body?: A.Body) => {
    if (!time || time.date.getTime() >= end) return;
    const e: SkyEvent = { t: time.date.getTime(), label, kind };
    if (body !== undefined) {
      const [alt, az] = bodyAltAz(body, time, obs);
      e.az = az;
      e.alt = alt;
    }
    events.push(e);
  };

  add(A.SearchRiseSet(A.Body.Sun, obs, -1, t0, span), 'Sunset', 'sun');
  add(A.SearchAltitude(A.Body.Sun, obs, -1, t0, span, limits.sunMaxAlt), `Sun ${limits.sunMaxAlt}° (dark begins)`, 'sun');
  add(A.SearchAltitude(A.Body.Sun, obs, +1, t0, span, limits.sunMaxAlt), `Sun ${limits.sunMaxAlt}° (dark ends)`, 'sun');
  add(A.SearchRiseSet(A.Body.Sun, obs, +1, t0, span), 'Sunrise', 'sun');

  add(A.SearchRiseSet(A.Body.Moon, obs, +1, t0, span), 'Moonrise', 'moon', A.Body.Moon);
  add(A.SearchRiseSet(A.Body.Moon, obs, -1, t0, span), 'Moonset', 'moon', A.Body.Moon);

  const body = targetBody(target);
  add(A.SearchAltitude(body, obs, +1, t0, span, 0), `${target.name} rises`, 'object', body);
  if (limits.objMinAlt > 0) {
    add(A.SearchAltitude(body, obs, +1, t0, span, limits.objMinAlt), `${target.name} reaches ${limits.objMinAlt}°`, 'object', body);
    add(A.SearchAltitude(body, obs, -1, t0, span, limits.objMinAlt), `${target.name} drops below ${limits.objMinAlt}°`, 'object', body);
  }
  const transit = A.SearchHourAngle(body, obs, 0, t0, +1);
  if (transit.time.date.getTime() < end && transit.hor.altitude > -90) {
    events.push({
      t: transit.time.date.getTime(),
      label: `${target.name} highest (${transit.hor.altitude.toFixed(0)}°)`,
      kind: 'object',
      az: transit.hor.azimuth,
      alt: transit.hor.altitude,
    });
  }
  add(A.SearchAltitude(body, obs, -1, t0, span, 0), `${target.name} sets`, 'object', body);

  return events.sort((a, b) => a.t - b.t);
}

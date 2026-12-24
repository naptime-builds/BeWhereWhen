import { describe, expect, it } from 'vitest';
import { addDays, dayOfWeek, tzOffsetMinutes, zonedToUtc } from './time';
import { galacticToEquatorial } from './galactic';
import { nightDetail, nightEvents, summarizeNight } from './night';
import { CATALOG, CORE_TARGET, entryTarget, parseDec, parseRA, planetTarget, searchCatalog } from './catalog';
import type { Limits, Site } from './types';

const SB: Site = { id: 'sb', name: 'Santa Barbara', lat: 34.4243, lon: -119.8932, elevation: 0, tz: 'America/Los_Angeles' };
const ATACAMA: Site = { id: 'at', name: 'Atacama', lat: -24.627, lon: -70.404, elevation: 2635, tz: 'America/Santiago' };
const TROMSO: Site = { id: 'tr', name: 'Tromsø', lat: 69.65, lon: 18.96, elevation: 0, tz: 'Europe/Oslo' };
const DEEP: Limits = { sunMaxAlt: -18, objMinAlt: 20, moonMaxAlt: 0, moonMaxIllum: 0 };
const m = (id: string) => entryTarget(CATALOG.find((e) => e.id === id)!);
const hm = (ms: number, tz: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms);

describe('time', () => {
  it('handles DST offsets', () => {
    expect(tzOffsetMinutes(Date.UTC(2026, 0, 15), 'America/Los_Angeles')).toBe(-480);
    expect(tzOffsetMinutes(Date.UTC(2026, 6, 15), 'America/Los_Angeles')).toBe(-420);
    expect(new Date(zonedToUtc('2026-07-04', 22, 0, 'America/Los_Angeles')).toISOString()).toBe('2026-07-05T05:00:00.000Z');
    expect(new Date(zonedToUtc('2026-01-04', 22, 0, 'America/Los_Angeles')).toISOString()).toBe('2026-01-05T06:00:00.000Z');
  });
  it('does date arithmetic', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(dayOfWeek('2026-12-04')).toBe(5);
  });
});

describe('galactic', () => {
  it('puts l=0,b=0 near Sgr A*', () => {
    const { ra, dec } = galacticToEquatorial(0, 0);
    expect(ra).toBeCloseTo(17.7611, 2);
    expect(dec).toBeCloseTo(-28.936, 1);
  });
});

describe('catalog', () => {
  it('finds objects by id, alias and name', () => {
    expect(searchCatalog('m31')[0].id).toBe('M31');
    expect(searchCatalog('NGC224')[0].id).toBe('M31');
    expect(searchCatalog('orion')[0].id).toBe('M42');
    expect(searchCatalog('heart')[0].id).toBe('IC 1805');
  });
  it('parses coordinates', () => {
    expect(parseRA('5h35m17s')).toBeCloseTo(5.588, 3);
    expect(parseRA('83.8')).toBeCloseTo(5.5867, 3);
    expect(parseDec('-5 23 28')).toBeCloseTo(-5.391, 3);
    expect(parseDec('+41°16\'')).toBeCloseTo(41.267, 3);
    expect(parseRA('25h')).toBeNull();
  });
});

describe('night', () => {
  it('places darkness where the exact events put it', () => {
    const d = nightDetail('2026-10-10', SB, m('M31'), DEEP);
    const events = nightEvents('2026-10-10', SB, m('M31'), DEEP);
    const dusk = events.find((e) => e.label.includes('dark begins'))!;
    const dawn = events.find((e) => e.label.includes('dark ends'))!;
    expect(Math.abs(d.dark!.start - dusk.t)).toBeLessThan(5 * 60000);
    expect(Math.abs(d.dark!.end - dawn.t)).toBeLessThan(5 * 60000);
    // Astronomical dusk in Santa Barbara in mid-October is a bit after 8 pm PDT.
    expect(hm(dusk.t, SB.tz) > '19:45' && hm(dusk.t, SB.tz) < '20:15').toBe(true);
    const sunset = events.find((e) => e.label === 'Sunset')!;
    expect(hm(sunset.t, SB.tz) > '18:25' && hm(sunset.t, SB.tz) < '18:45').toBe(true);
  });

  it('agrees between the summary and the detail', () => {
    const s = summarizeNight('2026-10-10', SB, m('M31'), DEEP, 5);
    const d = nightDetail('2026-10-10', SB, m('M31'), DEEP, 5);
    expect(s.hours).toBeCloseTo(d.hours, 5);
    expect(s.windows).toEqual(d.windows);
  });

  it('lets a faint moon through when the tolerance allows', () => {
    // 2026-11-24 is near full moon: strict limits lose most of the night.
    const strict = summarizeNight('2026-11-24', SB, m('M31'), DEEP);
    const tolerant = summarizeNight('2026-11-24', SB, m('M31'), { ...DEEP, moonMaxIllum: 1 });
    expect(strict.moonIllum).toBeGreaterThan(0.9);
    expect(tolerant.hours).toBeGreaterThan(strict.hours + 2);
  });

  it('finds the Milky Way core in a southern winter and reports its tilt', () => {
    const lim: Limits = { sunMaxAlt: -18, objMinAlt: 10, moonMaxAlt: 0, moonMaxIllum: 1 };
    const d = nightDetail('2026-07-01', ATACAMA, CORE_TARGET, lim);
    expect(d.hours).toBeGreaterThan(6);
    expect(d.bestAlt!).toBeGreaterThan(80);
    const tilts = d.bandTilt!.filter((x): x is number => x !== null);
    expect(tilts.length).toBeGreaterThan(0);
    expect(Math.min(...tilts)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...tilts)).toBeLessThanOrEqual(90);
  });

  it('has no darkness in an Arctic summer', () => {
    const s = summarizeNight('2026-06-21', TROMSO, m('M31'), DEEP);
    expect(s.darkHours).toBe(0);
    expect(s.hours).toBe(0);
    expect(s.bestAlt).toBeNull();
  });

  it('computes planets', () => {
    const s = summarizeNight('2026-10-10', SB, planetTarget('Saturn'), { ...DEEP, moonMaxIllum: 1 });
    expect(s.hours).toBeGreaterThan(0);
  });
});

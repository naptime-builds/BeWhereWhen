import type { FrameCheck } from './camera';

export interface Site {
  id: string;
  name: string;
  lat: number;
  lon: number;
  /** meters */
  elevation: number;
  /** IANA time zone, e.g. "America/Los_Angeles" */
  tz: string;
  /** Estimated light pollution, saved with the site. */
  sky?: { sqm: number; bortle: number } | null;
}

export type Target =
  | { kind: 'fixed'; id: string; name: string; subtitle?: string; ra: number; dec: number }
  | { kind: 'planet'; id: string; name: string; body: PlanetName }
  | { kind: 'core'; id: 'core'; name: string };

export type PlanetName = 'Mercury' | 'Venus' | 'Mars' | 'Jupiter' | 'Saturn' | 'Uranus' | 'Neptune';

export interface Limits {
  /** Sun must be below this altitude (deg). -18 = astronomical darkness. */
  sunMaxAlt: number;
  /** Object must be at or above this altitude (deg). */
  objMinAlt: number;
  /** The moon spoils the sky when it is above this altitude (deg)... */
  moonMaxAlt: number;
  /** ...unless its illuminated fraction (0-1) is at or below this. */
  moonMaxIllum: number;
  /** When set, the moon must also stay out of the camera frame (plus clearance) aimed at the target. */
  frame?: FrameCheck | null;
}

/** A span of time, in UTC milliseconds. */
export interface Span {
  start: number;
  end: number;
}

export interface NightSummary {
  /** Local calendar date of the evening the night begins. */
  date: string;
  /** Hours when every condition is met. */
  hours: number;
  /** Hours of darkness (sun below limit), ignoring the moon and object. */
  darkHours: number;
  /** Moon illuminated fraction 0-1 at local midnight. */
  moonIllum: number;
  /** Moon phase angle in degrees: 0 new, 90 first quarter, 180 full, 270 last quarter. */
  moonPhase: number;
  windows: Span[];
  /** Highest object altitude during darkness, or null if never dark. */
  bestAlt: number | null;
  /** Hours lost only because the moon was in or near the camera frame. */
  moonInFrameHours: number;
}

export interface Sample {
  /** Middle of the sampled interval (UTC ms). */
  t: number;
  sunAlt: number;
  moonAlt: number;
  moonAz: number;
  objAlt: number;
  objAz: number;
  /** Moon inside the camera frame plus clearance (false when no camera is set). */
  moonInFrame: boolean;
  good: boolean;
}

export interface NightDetail extends NightSummary {
  samples: Sample[];
  start: number;
  end: number;
  /** Sun below limit. */
  dark: Span | null;
  /** Milky Way band angle above the horizon at each sample (deg), for the core target. */
  bandTilt?: (number | null)[];
}

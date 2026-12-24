const POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];

export function compassPoint(az: number): string {
  return POINTS[Math.round((((az % 360) + 360) % 360) / 22.5) % 16];
}

export function formatAz(az: number): string {
  return `${Math.round(az)}° ${compassPoint(az)}`;
}

export function formatHours(h: number): string {
  if (h <= 0) return '0 h';
  const whole = Math.floor(h);
  const min = Math.round((h - whole) * 60);
  if (min === 60) return `${whole + 1} h`;
  return whole ? (min ? `${whole} h ${min} m` : `${whole} h`) : `${min} m`;
}

export function moonPhaseName(phase: number): string {
  const names = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
  return names[Math.round(phase / 45) % 8];
}

/** Sequential blue ramp, dark (few hours) to light (many hours). */
export const HEAT_STEPS = ['#0f4a96', '#1b64be', '#257de0', '#338ced', '#6aabf1', '#9dc8f7', '#cce3fd'];
export const HEAT_BREAKS = [1, 2, 3, 4, 6, 8];
export const HEAT_LABELS = ['<1', '1–2', '2–3', '3–4', '4–6', '6–8', '8+'];

export function heatIndex(hours: number): number {
  if (hours <= 0) return -1;
  const i = HEAT_BREAKS.findIndex((b) => hours < b);
  return i === -1 ? HEAT_STEPS.length - 1 : i;
}

/** Ink that reads on top of a heat step. */
export function heatInk(index: number): string {
  return index >= 4 ? '#0b0b0b' : '#ffffff';
}

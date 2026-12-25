// Elevation and time zone for a point, from Open-Meteo (free, no key).
// Used when a site is picked on the map, where the phone's own time zone may be wrong.

export interface PlaceInfo {
  elevation: number | null;
  tz: string | null;
}

export async function lookupPlace(lat: number, lon: number, signal?: AbortSignal): Promise<PlaceInfo> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&timezone=auto&forecast_days=1`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
  const json = (await res.json()) as { elevation?: number; timezone?: string };
  const tz = typeof json.timezone === 'string' && isValidZone(json.timezone) ? json.timezone : null;
  const elevation = typeof json.elevation === 'number' && Number.isFinite(json.elevation) ? Math.round(json.elevation) : null;
  return { elevation, tz };
}

function isValidZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

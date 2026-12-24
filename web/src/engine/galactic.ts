// Galactic <-> J2000 equatorial conversion (IAU 1958 galactic system, J2000 pole).
const DEG = Math.PI / 180;
const RA_NGP = 192.85948 * DEG;
const DEC_NGP = 27.12825 * DEG;
const L_NCP = 122.93192 * DEG;

/** Galactic (l, b) in degrees -> J2000 RA (hours) and Dec (degrees). */
export function galacticToEquatorial(lDeg: number, bDeg: number): { ra: number; dec: number } {
  const l = lDeg * DEG;
  const b = bDeg * DEG;
  const sinDec = Math.sin(b) * Math.sin(DEC_NGP) + Math.cos(b) * Math.cos(DEC_NGP) * Math.cos(L_NCP - l);
  const dec = Math.asin(sinDec);
  const y = Math.cos(b) * Math.sin(L_NCP - l);
  const x = Math.sin(b) * Math.cos(DEC_NGP) - Math.cos(b) * Math.sin(DEC_NGP) * Math.cos(L_NCP - l);
  let ra = (RA_NGP + Math.atan2(y, x)) / DEG;
  ra = ((ra % 360) + 360) % 360;
  return { ra: ra / 15, dec: dec / DEG };
}

/** Sagittarius A*, the Milky Way's centre (J2000). */
export const GALACTIC_CENTER = { ra: 17.761122, dec: -29.007811 };

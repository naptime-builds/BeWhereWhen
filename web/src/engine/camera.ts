// Camera field of view and the "is the moon in (or near) the frame?" test.

export interface SensorFormat {
  id: string;
  label: string;
  /** Sensor width and height in millimetres (landscape). */
  w: number;
  h: number;
  group: 'Camera' | 'Astro camera' | 'Custom';
}

export const SENSORS: SensorFormat[] = [
  { id: 'ff', label: 'Full frame (35 mm)', w: 36, h: 24, group: 'Camera' },
  { id: 'mf-44', label: 'Medium format 44×33 (GFX, Hasselblad X)', w: 43.8, h: 32.9, group: 'Camera' },
  { id: 'mf-54', label: 'Medium format 54×40 (Phase One IQ4)', w: 53.4, h: 40, group: 'Camera' },
  { id: 'apsh', label: 'APS-H (Canon)', w: 27.9, h: 18.6, group: 'Camera' },
  { id: 'apsc', label: 'APS-C (Sony, Nikon, Fujifilm, Pentax)', w: 23.5, h: 15.6, group: 'Camera' },
  { id: 'apsc-canon', label: 'APS-C (Canon)', w: 22.3, h: 14.9, group: 'Camera' },
  { id: 'm43', label: 'Micro Four Thirds', w: 17.3, h: 13, group: 'Camera' },
  { id: '1in', label: '1-inch', w: 13.2, h: 8.8, group: 'Camera' },
  { id: '1-1.7', label: '1/1.7-inch', w: 7.6, h: 5.7, group: 'Camera' },
  { id: '1-2.3', label: '1/2.3-inch', w: 6.17, h: 4.55, group: 'Camera' },
  { id: 'asi2600', label: 'APS-C astro (ZWO ASI2600, QHY268)', w: 23.5, h: 15.7, group: 'Astro camera' },
  { id: 'asi294', label: '4/3-inch astro (ZWO ASI294)', w: 19.1, h: 13, group: 'Astro camera' },
  { id: 'asi533', label: 'Square 1-inch astro (ZWO ASI533)', w: 11.31, h: 11.31, group: 'Astro camera' },
  { id: 'asi183', label: '1-inch astro (ZWO ASI183)', w: 13.2, h: 8.8, group: 'Astro camera' },
  { id: 'asi585', label: '1/1.2-inch astro (ZWO ASI585)', w: 11.2, h: 6.3, group: 'Astro camera' },
  { id: 'asi120', label: '1/3-inch guide camera (ZWO ASI120)', w: 4.8, h: 3.6, group: 'Astro camera' },
  { id: 'custom', label: 'Custom size…', w: 36, h: 24, group: 'Custom' },
];

export interface CameraSettings {
  /** When off, the frame check is skipped. */
  enabled: boolean;
  focalMm: number;
  sensorId: string;
  /** Used when sensorId is "custom". */
  customW: number;
  customH: number;
  orientation: 'landscape' | 'portrait';
  /** Extra clearance (deg) kept between the moon and the frame edge, for flare and internal reflections. */
  marginDeg: number;
}

export const DEFAULT_CAMERA: CameraSettings = {
  enabled: false,
  focalMm: 24,
  sensorId: 'ff',
  customW: 36,
  customH: 24,
  orientation: 'landscape',
  marginDeg: 10,
};

/** The frame the engine checks: full angular width and height plus the clearance, in degrees. */
export interface FrameCheck {
  hFov: number;
  vFov: number;
  margin: number;
}

const DEG = Math.PI / 180;

export function sensorSize(cam: CameraSettings): { w: number; h: number } {
  const s = SENSORS.find((x) => x.id === cam.sensorId) ?? SENSORS[0];
  const w = s.id === 'custom' ? cam.customW : s.w;
  const h = s.id === 'custom' ? cam.customH : s.h;
  return cam.orientation === 'portrait' ? { w: Math.min(w, h), h: Math.max(w, h) } : { w: Math.max(w, h), h: Math.min(w, h) };
}

/** Rectilinear field of view in degrees for a sensor dimension and focal length. */
export function fovDeg(sizeMm: number, focalMm: number): number {
  return (2 * Math.atan(sizeMm / (2 * focalMm))) / DEG;
}

export function cameraFov(cam: CameraSettings): { h: number; v: number; d: number } {
  const { w, h } = sensorSize(cam);
  return { h: fovDeg(w, cam.focalMm), v: fovDeg(h, cam.focalMm), d: fovDeg(Math.hypot(w, h), cam.focalMm) };
}

export function frameCheck(cam: CameraSettings): FrameCheck | null {
  if (!cam.enabled || !(cam.focalMm > 0)) return null;
  const fov = cameraFov(cam);
  return { hFov: fov.h, vFov: fov.v, margin: Math.max(0, cam.marginDeg) };
}

/**
 * Where a point appears relative to a level camera aimed at (alt0, az0):
 * angular offsets in degrees to the right (x) and up (y), from a gnomonic
 * projection. Returns null when the point is behind the camera.
 */
export function frameOffset(alt0: number, az0: number, alt: number, az: number): { x: number; y: number } | null {
  const h0 = alt0 * DEG;
  const h = alt * DEG;
  const dA = (az - az0) * DEG;
  const cosc = Math.sin(h0) * Math.sin(h) + Math.cos(h0) * Math.cos(h) * Math.cos(dA);
  if (cosc <= 1e-6) return null;
  const x = (Math.cos(h) * Math.sin(dA)) / cosc;
  const y = (Math.cos(h0) * Math.sin(h) - Math.sin(h0) * Math.cos(h) * Math.cos(dA)) / cosc;
  return { x: Math.atan(x) / DEG, y: Math.atan(y) / DEG };
}

/** Angular distance between two alt/az positions, in degrees. */
export function separation(alt1: number, az1: number, alt2: number, az2: number): number {
  const c = Math.sin(alt1 * DEG) * Math.sin(alt2 * DEG) + Math.cos(alt1 * DEG) * Math.cos(alt2 * DEG) * Math.cos((az1 - az2) * DEG);
  return Math.acos(Math.max(-1, Math.min(1, c))) / DEG;
}

/** Moon's apparent radius is ~0.26°; count it as in frame if any of its disc is inside the expanded frame. */
const MOON_RADIUS = 0.26;

/**
 * True when the moon falls inside the frame, widened by the clearance on every
 * side. The camera is assumed level (no roll) and centred on the target.
 */
export function moonInFrame(targetAlt: number, targetAz: number, moonAlt: number, moonAz: number, frame: FrameCheck): boolean {
  if (moonAlt < -MOON_RADIUS) return false;
  const off = frameOffset(targetAlt, targetAz, moonAlt, moonAz);
  if (!off) return false;
  const halfW = frame.hFov / 2 + frame.margin + MOON_RADIUS;
  const halfH = frame.vFov / 2 + frame.margin + MOON_RADIUS;
  return Math.abs(off.x) <= halfW && Math.abs(off.y) <= halfH;
}

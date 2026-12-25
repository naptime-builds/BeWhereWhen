import { SENSORS, cameraFov, sensorSize, type CameraSettings } from '../engine/camera';

interface Props {
  camera: CameraSettings;
  onChange: (camera: CameraSettings) => void;
}

const FOCALS = [14, 20, 24, 35, 50, 85, 135, 200, 400, 600];

export function cameraSummary(cam: CameraSettings): string {
  if (!cam.enabled) return 'Off: moon position in the frame not checked';
  const fov = cameraFov(cam);
  const sensor = SENSORS.find((s) => s.id === cam.sensorId);
  const name = sensor?.id === 'custom' ? `${cam.customW}×${cam.customH} mm` : sensor?.label.replace(/ \(.*\)$/, '') ?? '';
  return `${cam.focalMm} mm · ${name} · ${fov.h.toFixed(0)}°×${fov.v.toFixed(0)}° · moon ≥ ${cam.marginDeg}° outside frame`;
}

export function CameraEditor({ camera, onChange }: Props) {
  const set = (patch: Partial<CameraSettings>) => onChange({ ...camera, ...patch });
  const fov = cameraFov(camera);
  const size = sensorSize(camera);
  const groups = [...new Set(SENSORS.map((s) => s.group))];
  const num = (e: Event, fallback: number) => {
    const v = Number((e.target as HTMLInputElement).value);
    return Number.isFinite(v) && v > 0 ? v : fallback;
  };

  return (
    <div class="limits camera">
      <label class="switch-row">
        <input type="checkbox" checked={camera.enabled} onChange={(e) => set({ enabled: (e.target as HTMLInputElement).checked })} />
        <span>Keep the moon out of the frame</span>
      </label>
      <p class="hint">
        The frame is centred on the target with the camera held level. A night only counts while the moon stays outside the frame plus the
        clearance below, which allows for flare and internal reflections.
      </p>

      <div class={camera.enabled ? '' : 'disabled-block'}>
        <label class="field">
          <span>Focal length (mm)</span>
          <input type="number" inputMode="decimal" min="1" step="any" value={camera.focalMm} onInput={(e) => set({ focalMm: num(e, camera.focalMm) })} />
        </label>
        <div class="chips">
          {FOCALS.map((f) => (
            <button class={`chip${camera.focalMm === f ? ' on' : ''}`} onClick={() => set({ focalMm: f })}>{f}</button>
          ))}
        </div>

        <label class="field">
          <span>Sensor format</span>
          <select value={camera.sensorId} onChange={(e) => set({ sensorId: (e.target as HTMLSelectElement).value })}>
            {groups.map((g) => (
              <optgroup label={g}>
                {SENSORS.filter((s) => s.group === g).map((s) => (
                  <option value={s.id}>{s.id === 'custom' ? s.label : `${s.label} · ${s.w}×${s.h} mm`}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        {camera.sensorId === 'custom' && (
          <div class="two">
            <label class="field"><span>Width (mm)</span><input type="number" inputMode="decimal" step="any" value={camera.customW} onInput={(e) => set({ customW: num(e, camera.customW) })} /></label>
            <label class="field"><span>Height (mm)</span><input type="number" inputMode="decimal" step="any" value={camera.customH} onInput={(e) => set({ customH: num(e, camera.customH) })} /></label>
          </div>
        )}

        <div class="seg orient" role="group" aria-label="Orientation">
          {(['landscape', 'portrait'] as const).map((o) => (
            <button class={camera.orientation === o ? 'on' : ''} onClick={() => set({ orientation: o })}><i class={`orient-icon ${o}`} aria-hidden="true" />{o === 'landscape' ? 'Landscape' : 'Portrait'}</button>
          ))}
        </div>

        <label class="slider">
          <span class="slider-top"><span>Clearance beyond the frame edge</span><b>{camera.marginDeg}°</b></span>
          <input type="range" min={0} max={30} step={1} value={camera.marginDeg} onInput={(e) => set({ marginDeg: Number((e.target as HTMLInputElement).value) })} />
          <span class="hint">Around 10° covers most flare and ghosting from a bright moon just out of shot. Use more for older or uncoated lenses.</span>
        </label>

        <div class="fov-readout">
          <div><b>{fov.h.toFixed(1)}°</b><span>wide</span></div>
          <div><b>{fov.v.toFixed(1)}°</b><span>tall</span></div>
          <div><b>{fov.d.toFixed(1)}°</b><span>diagonal</span></div>
          <div><b>{size.w}×{size.h}</b><span>mm sensor</span></div>
        </div>
        <p class="hint">Assumes a rectilinear lens. Fisheye lenses cover more sky than this.</p>
      </div>
    </div>
  );
}

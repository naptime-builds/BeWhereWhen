import type { FrameCheck } from '../engine/camera';
import { frameOffset, separation } from '../engine/camera';
import type { NightDetail, Sample } from '../engine/types';
import { formatTime } from '../engine/time';
import { formatHours } from './format';
import { SERIES } from './AltitudeChart';

const W = 340;
const H = 240;

interface Props {
  night: NightDetail;
  frame: FrameCheck;
  tz: string;
  targetName: string;
}

/** The camera frame centred on the target, with the moon's path through the night drawn relative to it. */
export function FrameView({ night, frame, tz, targetName }: Props) {
  const s = night.samples;
  const outerW = frame.hFov / 2 + frame.margin;
  const outerH = frame.vFov / 2 + frame.margin;
  // Equal scale on both axes, with room around the clearance zone.
  const scale = Math.min(W / (2 * outerW * 1.35), H / (2 * outerH * 1.35));
  const ex = W / 2 / scale;
  const ey = H / 2 / scale;
  const px = (x: number) => W / 2 + x * scale;
  const py = (y: number) => H / 2 - y * scale;

  // Reference moment for the horizon line: middle of the first usable window,
  // else when the target is highest in the dark.
  const dark = s.filter((x) => x.sunAlt < -6);
  let ref: Sample | undefined;
  if (night.windows.length) {
    const w = night.windows[0];
    const mid = (w.start + w.end) / 2;
    ref = s.reduce((a, b) => (Math.abs(b.t - mid) < Math.abs(a.t - mid) ? b : a), s[0]);
  } else if (dark.length) {
    ref = dark.reduce((a, b) => (b.objAlt > a.objAlt ? b : a), dark[0]);
  }

  let horizon = '';
  let horizonInView = false;
  if (ref) {
    let pen = false;
    for (let dAz = -179; dAz <= 179; dAz += 1) {
      const off = frameOffset(ref.objAlt, ref.objAz, 0, ref.objAz + dAz);
      if (!off || Math.abs(off.x) > ex * 1.2) {
        pen = false;
        continue;
      }
      horizon += `${pen ? 'L' : 'M'}${px(off.x).toFixed(1)},${py(off.y).toFixed(1)}`;
      if (Math.abs(off.x) <= ex && Math.abs(off.y) <= ey) horizonInView = true;
      pen = true;
    }
  }

  // Moon track while it is up and the sky is at least nautically dark.
  const track: { d: string; inFrame: boolean }[] = [];
  const marks: { x: number; y: number; label: string }[] = [];
  let minSep = Infinity;
  let cur: { d: string; inFrame: boolean } | null = null;
  let lastMarkHour = -1;
  for (const x of s) {
    const up = x.moonAlt > 0 && x.sunAlt < -6;
    const off = up ? frameOffset(x.objAlt, x.objAz, x.moonAlt, x.moonAz) : null;
    if (up && x.objAlt > -5) minSep = Math.min(minSep, separation(x.objAlt, x.objAz, x.moonAlt, x.moonAz));
    const visible = off && Math.abs(off.x) < ex * 1.5 && Math.abs(off.y) < ey * 1.5;
    if (!visible) {
      if (cur) track.push(cur);
      cur = null;
      continue;
    }
    const pt = `${px(off!.x).toFixed(1)},${py(off!.y).toFixed(1)}`;
    if (!cur || cur.inFrame !== x.moonInFrame) {
      if (cur) {
        cur.d += `L${pt}`;
        track.push(cur);
      }
      cur = { d: `M${pt}`, inFrame: x.moonInFrame };
    } else {
      cur.d += `L${pt}`;
    }
    const hour = Math.floor(x.t / 3600000);
    if (hour !== lastMarkHour && hour % 2 === 0 && Math.abs(off!.x) < ex && Math.abs(off!.y) < ey) {
      marks.push({ x: px(off!.x), y: py(off!.y), label: formatTime(hour * 3600000, tz) });
      lastMarkHour = hour;
    }
  }
  if (cur) track.push(cur);

  const moonUpInDark = s.some((x) => x.moonAlt > 0 && x.sunAlt < -6);
  let verdict: string;
  if (night.moonInFrameHours > 0) verdict = `The moon is in or near the frame for ${formatHours(night.moonInFrameHours)} of otherwise usable time.`;
  else if (!moonUpInDark) verdict = 'The moon is below the horizon while it is dark.';
  else if (minSep < Infinity) verdict = `The moon stays clear of the frame. Its closest approach to ${targetName} is ${minSep.toFixed(0)}°.`;
  else verdict = 'The moon stays clear of the frame.';

  return (
    <figure class="chart frame-view">
      <div class="legend" aria-hidden="true">
        <span><i class="key-rect frame-key" />Frame</span>
        <span><i class="key-rect clearance-key" />Clearance</span>
        <span><i class="key-line dashed" style={{ borderColor: SERIES.moon }} />Moon path</span>
        {horizonInView && <span><i class="key-line" style={{ background: '#9aa3b5' }} />Horizon</span>}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Camera frame around ${targetName} with the moon's path`}>
        <defs>
          <clipPath id="frame-clip"><rect x="0" y="0" width={W} height={H} /></clipPath>
        </defs>
        <g clip-path="url(#frame-clip)">
          <rect x={px(-outerW)} y={py(outerH)} width={2 * outerW * scale} height={2 * outerH * scale} class="clearance" rx="3" />
          <rect x={px(-frame.hFov / 2)} y={py(frame.vFov / 2)} width={frame.hFov * scale} height={frame.vFov * scale} class="frame" />
          {horizonInView && <path d={horizon} class="horizon-line" />}
          {track.map((t) => (
            <path d={t.d} class={`series ${t.inFrame ? 'thick' : 'dashed'}`} stroke={SERIES.moon} />
          ))}
          {marks.map((m) => (
            <g>
              <circle cx={m.x} cy={m.y} r="3.5" fill={SERIES.moon} stroke="#121826" stroke-width="2" />
              <text class="direct" x={m.x + 6} y={m.y - 6}>{m.label}</text>
            </g>
          ))}
          <g class="target-mark">
            <line x1={W / 2 - 7} x2={W / 2 + 7} y1={H / 2} y2={H / 2} />
            <line x1={W / 2} x2={W / 2} y1={H / 2 - 7} y2={H / 2 + 7} />
          </g>
          <text class="tick" x={px(frame.hFov / 2) - 4} y={py(-frame.vFov / 2) - 5} text-anchor="end">{frame.hFov.toFixed(0)}°×{frame.vFov.toFixed(0)}° frame</text>
        </g>
      </svg>
      <p class={`frame-verdict ${night.moonInFrameHours > 0 ? 'bad' : 'ok'}`}>{night.moonInFrameHours > 0 ? '✕ ' : '✓ '}{verdict}</p>
      <figcaption>
        Camera held level and aimed at {targetName}{ref && horizonInView ? `; horizon shown at ${formatTime(ref.t, tz)}` : ''}. The moon's path is drawn relative to the target, which
        moves too. Solid stretches are where the moon spoils the frame.
      </figcaption>
    </figure>
  );
}

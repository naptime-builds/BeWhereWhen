import { useMemo, useRef, useState } from 'preact/hooks';
import type { Limits, NightDetail, Sample } from '../engine/types';
import { formatTime } from '../engine/time';
import { formatAz } from './format';

export const SERIES = { object: '#338ced', sun: '#e76624', moon: '#00a888' };

const W = 360;
const H = 230;
const PAD = { l: 30, r: 10, t: 12, b: 24 };
const Y_MIN = -10;
const Y_MAX = 90;

function skyShade(sunAlt: number): string {
  if (sunAlt >= 0) return '#2e3a52';
  if (sunAlt >= -6) return '#253047';
  if (sunAlt >= -12) return '#1c253a';
  if (sunAlt >= -18) return '#161e30';
  return '#121826';
}

interface Props {
  night: NightDetail;
  limits: Limits;
  tz: string;
  targetName: string;
}

export function AltitudeChart({ night, limits, tz, targetName }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  // Show from half an hour before sunset to half an hour after sunrise.
  const { samples, from, to } = useMemo(() => {
    const s = night.samples;
    const first = s.findIndex((x) => x.sunAlt < 0);
    let last = -1;
    for (let i = s.length - 1; i >= 0; i--) if (s[i].sunAlt < 0) { last = i; break; }
    if (first === -1) return { samples: s, from: 0, to: s.length - 1 };
    const from = Math.max(0, first - 6);
    const to = Math.min(s.length - 1, last + 6);
    return { samples: s.slice(from, to + 1), from, to };
  }, [night]);

  if (!samples.length) return null;
  const t0 = samples[0].t;
  const t1 = samples[samples.length - 1].t;
  const x = (t: number) => PAD.l + ((t - t0) / (t1 - t0)) * (W - PAD.l - PAD.r);
  const y = (alt: number) => PAD.t + ((Y_MAX - alt) / (Y_MAX - Y_MIN)) * (H - PAD.t - PAD.b);
  const step = samples.length > 1 ? samples[1].t - samples[0].t : 300000;
  const colW = (step / (t1 - t0)) * (W - PAD.l - PAD.r);

  const path = (key: 'objAlt' | 'moonAlt' | 'sunAlt') =>
    samples.map((s, i) => `${i ? 'L' : 'M'}${x(s.t).toFixed(1)},${y(s[key]).toFixed(1)}`).join('');

  // Hour ticks, every two hours of local time.
  const ticks: { t: number; label: string }[] = [];
  const hourMs = 3600000;
  for (let t = Math.ceil(t0 / hourMs) * hourMs; t <= t1; t += hourMs) {
    const hour = Number(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }).format(t));
    if (hour % 2 === 0) ticks.push({ t, label: formatTime(t, tz).replace(':00', '') });
  }

  // Direct labels at each series' highest point in view.
  const peak = (key: 'objAlt' | 'moonAlt') => samples.reduce((best, s) => (s[key] > best[key] ? s : best), samples[0]);
  const objPeak = peak('objAlt');
  const moonPeak = peak('moonAlt');

  // Each line's label sits just above or below its own line, whichever is clear
  // of the other lines and labels; labels near the right edge anchor to the end.
  const labels: { text: string; x: number; y: number; anchor: 'start' | 'middle' | 'end' }[] = [];
  const place = (text: string, s: Sample, key: 'objAlt' | 'moonAlt') => {
    const px = x(s.t);
    const anchor = px > W - PAD.r - 70 ? 'end' : px < PAD.l + 50 ? 'start' : 'middle';
    const lx = anchor === 'end' ? W - PAD.r - 2 : px;
    const others = (['objAlt', 'moonAlt', 'sunAlt'] as const).filter((k) => k !== key).map((k) => y(s[k]));
    const candidates = [y(s[key]) - 7, y(s[key]) + 15].filter((c) => c > PAD.t + 8 && c < H - PAD.b - 2);
    const clear = (c: number) =>
      others.every((o) => Math.abs(o - (c - 4)) > 9) && labels.every((l) => Math.abs(l.y - c) > 12 || Math.abs(l.x - lx) > 90);
    const py = candidates.find(clear);
    if (py !== undefined) labels.push({ text, x: lx, y: py, anchor });
  };
  if (objPeak.objAlt > Y_MIN) place(targetName.length > 18 ? 'Target' : targetName, objPeak, 'objAlt');
  if (moonPeak.moonAlt > 0) place('Moon', moonPeak, 'moonAlt');

  const onMove = (ev: PointerEvent) => {
    const rect = svgRef.current!.getBoundingClientRect();
    const px = ((ev.clientX - rect.left) / rect.width) * W;
    const t = t0 + ((px - PAD.l) / (W - PAD.l - PAD.r)) * (t1 - t0);
    const i = Math.round((t - t0) / step);
    setHover(Math.max(0, Math.min(samples.length - 1, i)));
  };

  const h = hover !== null ? samples[hover] : null;
  const tilt = h && night.bandTilt ? night.bandTilt[from + hover!] : null;
  void to;

  return (
    <figure class="chart">
      <div class="legend" aria-hidden="true">
        <span><i class="key-line" style={{ background: SERIES.object }} />{targetName}</span>
        <span><i class="key-line" style={{ background: SERIES.moon }} />Moon</span>
        <span><i class="key-line" style={{ background: SERIES.sun }} />Sun</span>
        <span><i class="key-rect usable" />Usable</span>
        {limits.frame && <span><i class="key-rect in-frame" />Moon in frame</span>}
      </div>
      <div class="chart-wrap">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Altitude of ${targetName}, the moon and the sun through the night`}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <clipPath id="plot">
              <rect x={PAD.l} y={PAD.t} width={W - PAD.l - PAD.r} height={H - PAD.t - PAD.b} />
            </clipPath>
          </defs>
          <g clip-path="url(#plot)">
            {samples.map((s) => (
              <rect x={x(s.t) - colW / 2} y={PAD.t} width={colW + 0.5} height={H - PAD.t - PAD.b} fill={skyShade(s.sunAlt)} />
            ))}
            {night.windows.map((w) => (
              <rect class="usable" x={x(w.start)} y={PAD.t} width={Math.max(1, x(w.end) - x(w.start))} height={H - PAD.t - PAD.b} />
            ))}
            {limits.frame &&
              samples.map((s) =>
                s.moonInFrame && s.sunAlt < limits.sunMaxAlt ? (
                  <rect class="in-frame" x={x(s.t) - colW / 2} y={H - PAD.b - 6} width={colW + 0.5} height="6" />
                ) : null,
              )}
            {[0, 30, 60, 90].map((a) => (
              <line class={a === 0 ? 'baseline' : 'grid'} x1={PAD.l} x2={W - PAD.r} y1={y(a)} y2={y(a)} />
            ))}
            {limits.objMinAlt > 0 && (
              <line class="threshold" x1={PAD.l} x2={W - PAD.r} y1={y(limits.objMinAlt)} y2={y(limits.objMinAlt)} />
            )}
            <path d={path('sunAlt')} class="series" stroke={SERIES.sun} />
            <path d={path('moonAlt')} class="series" stroke={SERIES.moon} />
            <path d={path('objAlt')} class="series" stroke={SERIES.object} />
            {h && (
              <g>
                <line class="crosshair" x1={x(h.t)} x2={x(h.t)} y1={PAD.t} y2={H - PAD.b} />
                {(['objAlt', 'moonAlt', 'sunAlt'] as const).map((k) =>
                  h[k] >= Y_MIN ? (
                    <circle cx={x(h.t)} cy={y(h[k])} r="4" fill={k === 'objAlt' ? SERIES.object : k === 'moonAlt' ? SERIES.moon : SERIES.sun} stroke="#121826" stroke-width="2" />
                  ) : null,
                )}
              </g>
            )}
          </g>
          {labels.map((l) => (
            <text class="direct" x={l.x} y={l.y} text-anchor={l.anchor}>{l.text}</text>
          ))}
          {[0, 30, 60, 90].map((a) => (
            <text class="tick" x={PAD.l - 4} y={y(a) + 3} text-anchor="end">{a}°</text>
          ))}
          {ticks.map((tk) => (
            <text class="tick" x={x(tk.t)} y={H - 8} text-anchor="middle">{tk.label}</text>
          ))}
        </svg>
        {h && (
          <div class="tooltip" style={{ left: `${(x(h.t) / W) * 100}%` }}>
            <div class="tt-time">{formatTime(h.t, tz)}</div>
            <div><i class="key-line" style={{ background: SERIES.object }} /><b>{h.objAlt.toFixed(0)}°</b> {formatAz(h.objAz)}</div>
            <div><i class="key-line" style={{ background: SERIES.moon }} /><b>{h.moonAlt.toFixed(0)}°</b> moon</div>
            <div><i class="key-line" style={{ background: SERIES.sun }} /><b>{h.sunAlt.toFixed(0)}°</b> sun</div>
            {tilt != null && <div><b>{tilt.toFixed(0)}°</b> band tilt</div>}
            <div class={h.good ? 'tt-good' : 'tt-bad'}>{h.good ? '✓ usable' : h.moonInFrame && h.sunAlt < limits.sunMaxAlt ? '✕ moon in frame' : '✕ not usable'}</div>
          </div>
        )}
      </div>
      <figcaption>
        Background shading steps through civil, nautical and astronomical twilight to full dark. Dashed line: your minimum altitude ({limits.objMinAlt}°).
      </figcaption>
    </figure>
  );
}

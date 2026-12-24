import type { NightDetail, Sample } from '../engine/types';
import { formatTime } from '../engine/time';
import { formatAz } from './format';
import { SERIES } from './AltitudeChart';

const S = 300;
const C = S / 2;
const R = 120;

function pt(alt: number, az: number): [number, number] {
  const r = (R * (90 - Math.max(0, alt))) / 90;
  const a = (az * Math.PI) / 180;
  return [C + r * Math.sin(a), C - r * Math.cos(a)];
}

/** Splits samples into runs that pass `keep`, as SVG path data. */
function runs(samples: Sample[], keep: (s: Sample) => boolean, alt: (s: Sample) => number, az: (s: Sample) => number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const s of samples) {
    if (keep(s)) {
      const [px, py] = pt(alt(s), az(s));
      cur += `${cur ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`;
    } else if (cur) {
      out.push(cur);
      cur = '';
    }
  }
  if (cur) out.push(cur);
  return out;
}

interface Props {
  night: NightDetail;
  tz: string;
  targetName: string;
}

/** Map-style compass (north up, east right) showing where to face through the night. */
export function SkyCompass({ night, tz, targetName }: Props) {
  const s = night.samples;
  const nightish = (x: Sample) => x.sunAlt < 0;
  const objAll = runs(s, (x) => x.objAlt >= 0 && nightish(x), (x) => x.objAlt, (x) => x.objAz);
  const objGood = runs(s, (x) => x.good, (x) => x.objAlt, (x) => x.objAz);
  const moon = runs(s, (x) => x.moonAlt >= 0 && nightish(x), (x) => x.moonAlt, (x) => x.moonAz);

  const marks = night.windows.flatMap((w) => {
    const first = s.find((x) => x.t >= w.start)!;
    const last = [...s].reverse().find((x) => x.t <= w.end)!;
    return [
      { s: first, label: formatTime(w.start, tz), kind: 'start' as const },
      { s: last, label: formatTime(w.end, tz), kind: 'end' as const },
    ];
  });

  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

  return (
    <figure class="chart compass">
      <div class="legend" aria-hidden="true">
        <span><i class="key-line thick" style={{ background: SERIES.object }} />Usable</span>
        <span><i class="key-line" style={{ background: SERIES.object, opacity: 0.45 }} />Above horizon</span>
        <span><i class="key-line dashed" style={{ borderColor: SERIES.moon }} />Moon</span>
      </div>
      <svg viewBox={`0 0 ${S} ${S}`} role="img" aria-label={`Compass showing where ${targetName} is in the sky through the night`}>
        <circle cx={C} cy={C} r={R} class="horizon" />
        {[30, 60].map((a) => (
          <g>
            <circle cx={C} cy={C} r={(R * (90 - a)) / 90} class="grid" fill="none" />
            <text class="tick" x={C + 3} y={C - (R * (90 - a)) / 90 - 3}>{a}°</text>
          </g>
        ))}
        {dirs.map((d, i) => {
          const [x1, y1] = pt(0, i * 45);
          const [lx, ly] = [C + (R + 14) * Math.sin((i * Math.PI) / 4), C - (R + 14) * Math.cos((i * Math.PI) / 4)];
          return (
            <g>
              <line x1={C} y1={C} x2={x1} y2={y1} class="grid" />
              <text class={i % 2 ? 'tick' : 'cardinal'} x={lx} y={ly + 4} text-anchor="middle">{d}</text>
            </g>
          );
        })}
        {moon.map((d) => <path d={d} class="series dashed" stroke={SERIES.moon} />)}
        {objAll.map((d) => <path d={d} class="series" stroke={SERIES.object} opacity="0.45" />)}
        {objGood.map((d) => <path d={d} class="series thick" stroke={SERIES.object} />)}
        {marks.map(({ s: m, label, kind }) => {
          const [px, py] = pt(m.objAlt, m.objAz);
          const dx = px < C ? -8 : 8;
          return (
            <g>
              {kind === 'start' ? (
                <circle cx={px} cy={py} r="5" fill={SERIES.object} stroke="#121826" stroke-width="2" />
              ) : (
                <rect x={px - 5} y={py - 5} width="10" height="10" rx="2" fill={SERIES.object} stroke="#121826" stroke-width="2" />
              )}
              <text class="direct" x={px + dx} y={py - 8} text-anchor={dx < 0 ? 'end' : 'start'}>{label}</text>
            </g>
          );
        })}
      </svg>
      {night.windows.length > 0 && (
        <ul class="facing">
          {night.windows.map((w) => {
            const a = s.find((x) => x.t >= w.start)!;
            const b = [...s].reverse().find((x) => x.t <= w.end)!;
            return (
              <li>
                <b>{formatTime(w.start, tz)}</b> ● {formatAz(a.objAz)}, {a.objAlt.toFixed(0)}° up → <b>{formatTime(w.end, tz)}</b> ■ {formatAz(b.objAz)}, {b.objAlt.toFixed(0)}° up
              </li>
            );
          })}
        </ul>
      )}
      <figcaption>Map view: north is up and east is right, as on a compass held flat. The centre is straight overhead and the outer ring is the horizon.</figcaption>
    </figure>
  );
}

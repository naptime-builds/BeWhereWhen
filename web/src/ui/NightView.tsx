import { useMemo } from 'preact/hooks';
import type { Limits, Site, Target } from '../engine/types';
import { nightDetail, nightEvents } from '../engine/night';
import { addDays, formatDate, formatTime } from '../engine/time';
import { AltitudeChart } from './AltitudeChart';
import { SkyCompass } from './SkyCompass';
import { MoonIcon } from './MoonIcon';
import { Sheet } from './Sheet';
import { FrameView } from './FrameView';
import { formatAz, formatHours, moonPhaseName } from './format';

interface Props {
  date: string;
  site: Site;
  target: Target;
  limits: Limits;
  onClose: () => void;
  onDate: (date: string) => void;
}

function describeTilt(deg: number): string {
  if (deg < 25) return 'low arch, close to flat along the horizon';
  if (deg < 60) return 'a diagonal across the frame';
  return 'nearly vertical, a column rising from the horizon';
}

export function NightView({ date, site, target, limits, onClose, onDate }: Props) {
  const night = useMemo(() => nightDetail(date, site, target, limits), [date, site, target, limits]);
  const events = useMemo(() => nightEvents(date, site, target, limits), [date, site, target, limits]);

  const tiltAt = (t: number) => {
    if (!night.bandTilt) return null;
    const i = night.samples.findIndex((s) => s.t >= t);
    return i >= 0 ? night.bandTilt[i] : null;
  };

  const title = `${formatDate(date, { weekday: 'short', month: 'short', day: 'numeric' })} → ${formatDate(addDays(date, 1), { weekday: 'short', day: 'numeric' })}`;

  return (
    <Sheet
      title={title}
      onClose={onClose}
      actions={
        <>
          <button class="icon-btn" onClick={() => onDate(addDays(date, -1))} aria-label="Previous night">‹‹</button>
          <button class="icon-btn" onClick={() => onDate(addDays(date, 1))} aria-label="Next night">››</button>
        </>
      }
    >
      <p class="night-sub">{target.name} from {site.name}</p>

      <div class="stats">
        <div class="stat">
          <span class="stat-value">{formatHours(night.hours)}</span>
          <span class="stat-label">usable</span>
        </div>
        <div class="stat">
          <span class="stat-value">{formatHours(night.darkHours)}</span>
          <span class="stat-label">dark (sun &lt; {limits.sunMaxAlt}°)</span>
        </div>
        <div class="stat">
          <span class="stat-value">
            <MoonIcon phase={night.moonPhase} size={18} south={site.lat < 0} /> {Math.round(night.moonIllum * 100)}%
          </span>
          <span class="stat-label">{moonPhaseName(night.moonPhase)}</span>
        </div>
        <div class="stat">
          <span class="stat-value">{night.bestAlt === null ? '—' : `${night.bestAlt.toFixed(0)}°`}</span>
          <span class="stat-label">highest in dark</span>
        </div>
      </div>

      {night.windows.length ? (
        <ul class="windows">
          {night.windows.map((w) => (
            <li>
              <b>{formatTime(w.start, site.tz)} – {formatTime(w.end, site.tz)}</b>
              <span>{formatHours((w.end - w.start) / 3600000)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p class="empty">
          No usable time tonight with these conditions.
          {night.darkHours === 0 ? ' The sky never gets dark enough.' : night.moonInFrameHours > 0 ? ' The moon is in or near the camera frame.' : ''}
        </p>
      )}

      <AltitudeChart night={night} limits={limits} tz={site.tz} targetName={target.name} />

      {limits.frame && <FrameView night={night} frame={limits.frame} tz={site.tz} targetName={target.name} />}

      {target.kind === 'core' && night.windows.length > 0 && (
        <section class="card">
          <h3>Milky Way band</h3>
          {night.windows.map((w) => {
            const a = tiltAt(w.start);
            const b = tiltAt(w.end - 1);
            return (
              <p>
                {a != null && <>At {formatTime(w.start, site.tz)} the band is about <b>{a.toFixed(0)}°</b> from the horizon ({describeTilt(a)}). </>}
                {b != null && <>By {formatTime(w.end, site.tz)} it is about <b>{b.toFixed(0)}°</b> ({describeTilt(b)}).</>}
              </p>
            );
          })}
          <p class="hint">Measured at the galactic core. Use it to choose a horizontal or vertical frame or panorama.</p>
        </section>
      )}

      <SkyCompass night={night} tz={site.tz} targetName={target.name} />

      <section class="card">
        <h3>Timeline</h3>
        <table class="events">
          <tbody>
            {events.map((e) => (
              <tr class={`ev-${e.kind}`}>
                <td class="ev-time">{formatTime(e.t, site.tz)}</td>
                <td>{e.label}</td>
                <td class="ev-az">{e.az !== undefined && e.kind !== 'sun' ? formatAz(e.az) : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </Sheet>
  );
}
